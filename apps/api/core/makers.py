"""AI Makers core (Dec 11, 2026 — continue-builds 5 + 6 + 7 + 8).

Owner direction: "Keep building new things on it more ai." New AI
makers on the proven Wallpaper Maker pattern:

- Image makers (logo, sticker, profile picture, meme, thumbnail,
  book cover, coloring page, flyer, business card, greeting card,
  tattoo design, interior design, pet portrait): real
  Pollinations free-tier generation via
  ``core.wallpapers`` (same honest provider labeling and errors;
  failures never create rows). Meme/thumbnail/book-cover/flyer/
  business-card/greeting-card text is baked into the stored bytes
  with Pillow.
- Text makers (caption + hashtags, story ideas, name generator,
  prompt enhancer, poem + song lyrics, recipe, workout plan,
  resume helper): real model through
  the gateway. When no model
  is connected the gateway returns a labelled stub — this module
  turns that into an honest 503 and saves nothing. Stub text is
  never presented as a real AI result.
- Ringtone maker: real ElevenLabs TTS MP3 via ``core.voice``
  (premade voice, free plan). No voice connected → honest 503,
  nothing saved, audio never faked.

Tier gates (``core/plans``): Starter gets all six makers with core
styles and daily caps (5 image / 10 text generations per day);
Creator adds every style + higher caps (50 / 100); trial mirrors
Creator features with mid caps (20 / 50); owner everything free
forever, uncapped. All rows are user-scoped (404 for anyone else's).
"""
from __future__ import annotations

import datetime as dt
import io
import re
import uuid

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

import db_models as m

from . import gateway, plans
from .wallpapers import LICENSE as IMAGE_LICENSE
from .wallpapers import CLOUDFLARE_PROVIDER_NOTE, FALLBACK_PROVIDER_NOTE
from .wallpapers import PROVIDER_NOTE as IMAGE_PROVIDER_NOTE
from .wallpapers import _fetch_image, _fetch_pollinations  # noqa: F401 (_fetch_pollinations kept for tests/monkeypatching)

IMAGE_PROVIDER = "pollinations"
TEXT_LICENSE = "Generated with a real AI model through the Magic of AI gateway (free-tier provider)."

#: Square output for every image maker (free tier caps the long side
#: at 768px — stated honestly in the UI via the provider note).
IMAGE_SIZE = (768, 768)
IMAGE_ASPECT = "1:1"


def _style(label: str, suffix: str, creator: bool = False) -> dict:
    return {"label": label, "suffix": suffix, "creator_only": creator}


#: kind -> maker definition. ``feature`` is the plans.py flag;
#: ``prompt_tail`` is appended to every generation prompt.
MAKERS: dict[str, dict] = {
    "logo": {
        "label": "AI Logo Maker",
        "feature": "logo_maker",
        "media": "image",
        "blurb": "A logo for your brand, channel, or business.",
        "prompt_tail": "professional logo design, centered emblem, clean vector style, solid dark background, no photo, no mockup",
        "default_style": "galaxy",
        "styles": {
            "galaxy": _style("Galaxy", "violet and cyan nebula glow, cosmic emblem, futuristic"),
            "minimal": _style("Minimal", "minimalist flat design, simple geometric shapes, lots of negative space"),
            "neon": _style("Neon", "glowing neon sign style, violet and pink neon on black"),
            "vintage": _style("Vintage", "vintage badge emblem, retro typography feel, warm tones", creator=True),
            "luxury": _style("Luxury", "luxury gold foil emblem, elegant serif feel, premium black and gold", creator=True),
            "playful": _style("Playful", "playful rounded shapes, bright gradient colors, friendly mascot energy", creator=True),
        },
    },
    "sticker": {
        "label": "AI Sticker Maker",
        "feature": "sticker_maker",
        "media": "image",
        "blurb": "Sticker-style art for chats, laptops, and notebooks.",
        "prompt_tail": "die-cut sticker art, thick white border outline, single centered character, solid plain background, bold colors",
        "default_style": "cute",
        "styles": {
            "cute": _style("Cute", "kawaii cute style, big eyes, soft pastel colors"),
            "galaxy": _style("Galaxy", "cosmic galaxy colors, violet nebula, glowing stars"),
            "anime": _style("Anime", "anime illustration style, vibrant, clean line art"),
            "retro": _style("Retro", "retro 80s sticker style, sunset gradient, chrome outlines", creator=True),
            "graffiti": _style("Graffiti", "street graffiti art style, spray paint, bold outlines", creator=True),
            "holographic": _style("Holographic", "holographic iridescent sheen, rainbow chrome reflections", creator=True),
        },
    },
    "profile_pic": {
        "label": "AI Profile Picture Maker",
        "feature": "profile_pic_maker",
        "media": "image",
        "blurb": "A profile picture that pops — set it with one tap.",
        "prompt_tail": "profile picture portrait, head and shoulders, centered face, looking at camera, detailed, vibrant",
        "default_style": "galaxy-portrait",
        "styles": {
            "galaxy-portrait": _style("Galaxy Portrait", "violet nebula background, cosmic rim light, cinematic portrait"),
            "anime": _style("Anime", "anime portrait style, detailed eyes, vibrant hair, clean illustration"),
            "cyberpunk": _style("Cyberpunk", "cyberpunk portrait, neon violet and cyan lighting, futuristic"),
            "fantasy": _style("Fantasy", "epic fantasy portrait, magical glow, ornate details", creator=True),
            "pixel": _style("Pixel Art", "detailed pixel art portrait, retro game sprite style", creator=True),
            "comic": _style("Comic", "bold comic book portrait, halftone dots, strong ink outlines", creator=True),
        },
    },
    "meme": {
        "label": "AI Meme Maker",
        "feature": "meme_maker",
        "media": "image",
        "blurb": "A meme image with your caption baked in.",
        "prompt_tail": "funny meme image, expressive, clear single subject, space at top and bottom for caption text, no text in image",
        "default_style": "classic",
        "styles": {
            "classic": _style("Classic", "classic meme photo style, bright and clear"),
            "galaxy": _style("Galaxy", "cosmic galaxy setting, violet nebula, stars"),
            "cartoon": _style("Cartoon", "funny cartoon illustration, exaggerated expressions"),
            "surreal": _style("Surreal", "surreal dreamlike scene, absurd and funny", creator=True),
            "retro": _style("Retro", "retro film photo look, 90s snapshot energy", creator=True),
        },
    },
    "caption": {
        "label": "AI Caption + Hashtag Generator",
        "feature": "caption_generator",
        "media": "text",
        "blurb": "Captions and hashtags for your posts, in your tone.",
    },
    "story_idea": {
        "label": "AI Story Idea Generator",
        "feature": "story_ideas",
        "media": "text",
        "blurb": "Fresh story ideas you can start writing with one tap.",
    },
    # --- continue-build 6 (Dec 11, 2026) ---
    "thumbnail": {
        "label": "AI Thumbnail Maker",
        "feature": "thumbnail_maker",
        "media": "image",
        "blurb": "A click-worthy 16:9 video thumbnail with your title baked in.",
        "prompt_tail": "eye-catching video thumbnail background, bold dramatic composition, one clear subject, strong contrast, empty space at the bottom for title text, no text in image",
        "default_style": "galaxy",
        "size": (768, 432),
        "aspect": "16:9",
        "styles": {
            "galaxy": _style("Galaxy", "violet nebula, cosmic glow, cinematic space backdrop"),
            "bold": _style("Bold", "high saturation, dramatic lighting, exaggerated expression energy"),
            "cinematic": _style("Cinematic", "cinematic film still, moody lighting, shallow depth of field"),
            "gaming": _style("Gaming", "vibrant gaming art, neon accents, dynamic action pose", creator=True),
            "minimal": _style("Minimal", "clean minimal background, one subject, lots of negative space", creator=True),
            "horror": _style("Horror", "dark horror atmosphere, eerie fog, unsettling shadows", creator=True),
        },
    },
    "book_cover": {
        "label": "AI Book Cover Maker",
        "feature": "book_cover_maker",
        "media": "image",
        "blurb": "A portrait book cover with your title and name baked in.",
        "prompt_tail": "professional book cover artwork, portrait orientation, one striking central image, atmospheric, empty space at the top for the title, no text in image",
        "default_style": "galaxy",
        "size": (512, 768),
        "aspect": "2:3",
        "styles": {
            "galaxy": _style("Galaxy", "violet nebula and stars, cosmic magical atmosphere"),
            "fantasy": _style("Fantasy", "epic fantasy illustration, painterly, magical light"),
            "kids": _style("Kids", "whimsical children's book illustration, bright and friendly"),
            "mystery": _style("Mystery", "moody mystery cover, shadows and a single light source", creator=True),
            "romance": _style("Romance", "soft romantic illustration, warm golden light", creator=True),
            "sci-fi": _style("Sci-Fi", "retro sci-fi pulp cover art, bold colors, dramatic sky", creator=True),
        },
    },
    "ringtone": {
        "label": "AI Ringtone Maker",
        "feature": "ringtone_maker",
        "media": "audio",
        "blurb": "Your phrase spoken by a real AI voice — download the MP3 for your phone.",
    },
    "name_gen": {
        "label": "AI Name Generator",
        "feature": "name_generator",
        "media": "text",
        "blurb": "Names with meanings — for a business, character, world, band, channel, or pet.",
    },
    "prompt_enhance": {
        "label": "AI Prompt Enhancer",
        "feature": "prompt_enhancer",
        "media": "text",
        "blurb": "Turn a rough idea into stronger prompts for images, video, stories, or music.",
    },
    # --- continue-build 7 (Dec 11, 2026) ---
    "coloring_page": {
        "label": "AI Coloring Page Maker",
        "feature": "coloring_page_maker",
        "media": "image",
        "blurb": "Printable black-and-white coloring pages for kids and grown-ups.",
        "prompt_tail": "black and white coloring book page, clean bold outlines, white background, no shading, no gray, no color, large open areas to color in, printable line art, no text",
        "default_style": "kids",
        "size": (512, 768),
        "aspect": "2:3",
        "styles": {
            "kids": _style("Kids", "simple cute shapes, thick outlines, friendly and easy to color"),
            "animals": _style("Animals", "cute animals with clear outlines and simple patterns"),
            "galaxy": _style("Galaxy", "stars, planets, rockets and a friendly wizard, cosmic outlines"),
            "mandala": _style("Mandala", "intricate mandala pattern, symmetrical detailed line work", creator=True),
            "fantasy": _style("Fantasy", "dragons, castles and magical creatures, detailed fantasy line art", creator=True),
            "detailed": _style("Detailed", "highly detailed adult coloring page, fine line work, many small areas", creator=True),
        },
    },
    "flyer": {
        "label": "AI Flyer + Invitation Maker",
        "feature": "flyer_maker",
        "media": "image",
        "blurb": "A party, event, or invitation flyer with your headline baked in.",
        "prompt_tail": "eye-catching event flyer background artwork, portrait orientation, festive composition, empty space at the top for a headline and at the bottom for details, no text in image",
        "default_style": "galaxy",
        "size": (512, 768),
        "aspect": "2:3",
        "styles": {
            "galaxy": _style("Galaxy", "violet nebula and glowing stars, magical celebration backdrop"),
            "party": _style("Party", "colorful balloons and confetti, joyful birthday party energy"),
            "bold": _style("Bold", "high saturation, dramatic lighting, big-event poster energy"),
            "elegant": _style("Elegant", "elegant gold and cream, wedding invitation feel, soft florals", creator=True),
            "retro": _style("Retro", "retro poster art, vintage typography feel, warm sunset tones", creator=True),
            "minimal": _style("Minimal", "clean minimal background, one subject, lots of negative space", creator=True),
        },
    },
    "business_card": {
        "label": "AI Business Card Maker",
        "feature": "business_card_maker",
        "media": "image",
        "blurb": "A business card design with your name and contact baked in.",
        "prompt_tail": "professional business card background design, landscape orientation, clean layout, empty space on the left for name and contact text, no text in image",
        "default_style": "galaxy",
        "size": (768, 432),
        "aspect": "16:9",
        "styles": {
            "galaxy": _style("Galaxy", "deep violet nebula, glowing stars, futuristic premium feel"),
            "minimal": _style("Minimal", "clean white and light gray, simple geometric accent, lots of negative space"),
            "bold": _style("Bold", "bold gradient colors, strong shapes, modern startup energy"),
            "luxury": _style("Luxury", "black and gold foil, elegant premium business card", creator=True),
            "neon": _style("Neon", "glowing neon violet and cyan on black, nightclub energy", creator=True),
            "vintage": _style("Vintage", "vintage letterpress feel, warm cream and brown tones", creator=True),
        },
    },
    "poem": {
        "label": "AI Poem + Song Lyrics Maker",
        "feature": "poem_maker",
        "media": "text",
        "blurb": "Poems and song lyrics in the form and mood you pick.",
    },
    "recipe": {
        "label": "AI Recipe Maker",
        "feature": "recipe_maker",
        "media": "text",
        "blurb": "A full recipe from your ingredients, cuisine, and diet.",
    },
    # --- continue-build 8 (Dec 11, 2026) ---
    "greeting_card": {
        "label": "AI Greeting Card Maker",
        "feature": "greeting_card_maker",
        "media": "image",
        "blurb": "A greeting card with your message baked in — download and send it.",
        "prompt_tail": "beautiful greeting card front artwork, portrait orientation, warm heartfelt composition, empty space in the lower half for a message, no text in image",
        "default_style": "galaxy",
        "size": (512, 768),
        "aspect": "2:3",
        "styles": {
            "galaxy": _style("Galaxy", "violet nebula and glowing stars, magical celebration backdrop"),
            "birthday": _style("Birthday", "colorful balloons, cake and confetti, joyful birthday energy"),
            "floral": _style("Floral", "soft watercolor flowers and leaves, gentle pastel colors"),
            "thank_you": _style("Thank You", "warm golden light, gratitude and kindness, soft bokeh", creator=True),
            "elegant": _style("Elegant", "elegant gold and cream, wedding card feel, soft florals", creator=True),
            "funny": _style("Funny", "silly cartoon scene, exaggerated expressions, playful humor", creator=True),
            "holiday": _style("Holiday", "cozy holiday scene, twinkling lights, snow and warm glow", creator=True),
        },
    },
    "tattoo_design": {
        "label": "AI Tattoo Design Maker",
        "feature": "tattoo_design_maker",
        "media": "image",
        "blurb": "Tattoo flash designs to take to your artist.",
        "prompt_tail": "tattoo flash design artwork, single centered design, clean bold outlines, plain white background, no skin, no body, no text",
        "default_style": "galaxy",
        "styles": {
            "galaxy": _style("Galaxy", "cosmic wizard and stars, violet nebula colors, glowing accents"),
            "traditional": _style("Traditional", "american traditional tattoo style, bold lines, classic red green and gold"),
            "fine_line": _style("Fine Line", "delicate fine-line black ink, minimal, elegant detail"),
            "tribal": _style("Tribal", "bold black tribal tattoo pattern, sharp flowing shapes", creator=True),
            "watercolor": _style("Watercolor", "watercolor splash tattoo style, soft color bleeds", creator=True),
            "blackwork": _style("Blackwork", "heavy blackwork tattoo style, solid black shapes, dotwork shading", creator=True),
        },
    },
    "interior_design": {
        "label": "AI Interior Design Visualizer",
        "feature": "interior_design_maker",
        "media": "image",
        "blurb": "See a room redesigned in the style you pick.",
        "prompt_tail": "interior design photograph of a beautifully styled room, wide 16:9 view, natural light, magazine quality, no people, no text",
        "default_style": "galaxy",
        "size": (768, 432),
        "aspect": "16:9",
        "styles": {
            "galaxy": _style("Galaxy", "deep violet walls, star ceiling, glowing nebula accents, futuristic furniture"),
            "modern": _style("Modern", "clean modern interior, neutral tones, sleek furniture, big windows"),
            "cozy": _style("Cozy", "warm cozy interior, soft blankets, fireplace glow, wooden textures"),
            "luxury": _style("Luxury", "luxury interior, marble and gold accents, designer furniture", creator=True),
            "minimalist": _style("Minimalist", "minimalist interior, white and light wood, calm empty space", creator=True),
            "boho": _style("Boho", "bohemian interior, plants, woven textures, warm earthy colors", creator=True),
        },
    },
    "pet_portrait": {
        "label": "AI Pet Portrait Maker",
        "feature": "pet_portrait_maker",
        "media": "image",
        "blurb": "A portrait of your pet from your description.",
        "prompt_tail": "adorable pet portrait, head and shoulders, centered, looking at camera, detailed fur, vibrant",
        "default_style": "galaxy",
        "styles": {
            "galaxy": _style("Galaxy", "violet nebula background, cosmic rim light, stars"),
            "royal": _style("Royal", "regal royal portrait, velvet robe and crown, classical painting feel"),
            "cartoon": _style("Cartoon", "cute cartoon illustration, big eyes, bright colors"),
            "astronaut": _style("Astronaut", "pet astronaut in a space suit, galaxy background, helmet reflections", creator=True),
            "superhero": _style("Superhero", "pet superhero with a cape, comic book style, dramatic pose", creator=True),
            "oil_painting": _style("Oil Painting", "classical oil painting portrait, rich brushstrokes, museum quality", creator=True),
        },
    },
    "icon_pack": {
        "label": "AI Icon Pack Maker",
        "feature": "icon_pack_maker",
        "media": "image",
        "blurb": "A matching set of phone app icons in one style (Phone Studio).",
        "prompt_tail": "set of 12 matching mobile app icons in a neat grid, rounded square icons, consistent style, flat design, dark background, no text labels",
        "default_style": "galaxy",
        "styles": {
            "galaxy": _style("Galaxy", "violet nebula and cyan glow icons, cosmic"),
            "neon": _style("Neon", "glowing neon outline icons on black"),
            "minimal": _style("Minimal", "minimalist flat icons, simple shapes, calm colors"),
            "anime": _style("Anime", "cute anime style icons, vibrant", creator=True),
            "gold": _style("Gold", "luxury gold foil icons on black", creator=True),
            "pixel": _style("Pixel", "retro pixel art icons", creator=True),
        },
    },
    "launcher_theme": {
        "label": "AI Phone Launcher Theme Maker",
        "feature": "launcher_theme_maker",
        "media": "image",
        "blurb": "A full phone home-screen theme pack: wallpaper, matching icons and widget styling in one download.",
        "prompt_tail": "phone home screen wallpaper art, vertical composition, rich detail, space for app icons, no text, no phone mockup, no icons drawn in image",
        "default_style": "galaxy",
        "size": (432, 768),
        "aspect": "9:16",
        "styles": {
            "galaxy": _style("Galaxy", "violet nebula and cyan starlight, cosmic wizard energy"),
            "neon": _style("Neon", "glowing neon violet and pink on deep black, futuristic"),
            "minimal": _style("Minimal", "minimalist soft gradient, calm negative space, elegant"),
            "anime": _style("Anime", "anime illustration, vibrant cosmic sky, clean line art", creator=True),
            "gold": _style("Gold", "luxury black and gold, elegant stardust, premium", creator=True),
            "cyberpunk": _style("Cyberpunk", "cyberpunk city glow, violet and cyan neon rain", creator=True),
        },
    },
    # --- continue-build 11 (Dec 15, 2026) ---
    "outfit": {
        "label": "AI Outfit Maker",
        "feature": "outfit_maker",
        "media": "image",
        "blurb": "A full outfit design — describe the look, pick a style.",
        "prompt_tail": "fashion outfit design, full outfit on a mannequin, portrait orientation, studio lighting, detailed fabric, plain dark background, no text",
        "default_style": "galaxy",
        "size": (512, 768),
        "aspect": "2:3",
        "styles": {
            "galaxy": _style("Galaxy", "violet nebula fabric, glowing star accents, cosmic wizard fashion"),
            "streetwear": _style("Streetwear", "bold streetwear, hoodie and sneakers energy, urban fashion"),
            "elegant": _style("Elegant", "elegant formal outfit, tailored lines, premium fabrics"),
            "cyberpunk": _style("Cyberpunk", "cyberpunk outfit, neon violet and cyan techwear, futuristic", creator=True),
            "vintage": _style("Vintage", "vintage retro outfit, warm tones, classic tailoring", creator=True),
            "royal": _style("Royal", "royal regal outfit, velvet and gold trim, crown-worthy", creator=True),
        },
    },
    "translate": {
        "label": "AI Translator",
        "feature": "translator_maker",
        "media": "text",
        "blurb": "Translate anything into 16 languages — with pronunciation and usage notes.",
    },
    "brand_kit": {
        "label": "AI Brand Kit Maker",
        "feature": "brand_kit_maker",
        "media": "image",
        "blurb": "Turn a logo into a full brand kit: avatar, banner, favicons, palette, guidelines — one ZIP.",
        "prompt_tail": "professional logo design, centered emblem, clean vector style, solid dark background, no photo, no mockup",
        "default_style": "galaxy",
        "styles": {
            "galaxy": _style("Galaxy", "violet and cyan nebula glow, cosmic emblem, futuristic"),
            "minimal": _style("Minimal", "minimalist flat design, simple geometric shapes, lots of negative space"),
            "neon": _style("Neon", "glowing neon sign style, violet and pink neon on black"),
            "vintage": _style("Vintage", "vintage badge emblem, retro typography feel, warm tones", creator=True),
            "luxury": _style("Luxury", "luxury gold foil emblem, elegant serif feel, premium black and gold", creator=True),
            "playful": _style("Playful", "playful rounded shapes, bright gradient colors, friendly mascot energy", creator=True),
        },
    },
    "daily_idea": {
        "label": "Daily AI Idea",
        "feature": "daily_idea_feed",
        "media": "text",
        "blurb": "One fresh AI idea every day — free for everyone, yours all day.",
    },
    # --- continue-build 12 (Dec 15, 2026) ---
    "dream_journal": {
        "label": "AI Dream Journal Interpreter",
        "feature": "dream_journal_maker",
        "media": "text",
        "blurb": "Write last night's dream — get its symbols, meaning, and a journaling prompt.",
    },
    "presentation": {
        "label": "AI Presentation Maker",
        "feature": "presentation_maker",
        "media": "text",
        "blurb": "A slide-by-slide deck with speaker notes and a visual idea per slide.",
    },
    "social_calendar": {
        "label": "AI Social Calendar Maker",
        "feature": "social_calendar_maker",
        "media": "text",
        "blurb": "A draft content calendar — ready-to-post drafts you publish yourself.",
    },
    "comic_page": {
        "label": "AI Comic Page Maker",
        "feature": "comic_page_maker",
        "media": "image",
        "blurb": "Turn a story scene into a 4-panel comic page.",
        "prompt_tail": "comic book page with 4 panels in a 2x2 grid, clear panel borders, expressive characters, speech-bubble space, portrait orientation, no text, no words, no letters",
        "default_style": "galaxy",
        "size": (512, 768),
        "aspect": "2:3",
        "styles": {
            "galaxy": _style("Galaxy", "violet nebula and glowing stars, cosmic comic art"),
            "anime": _style("Anime", "anime manga illustration, vibrant, clean line art"),
            "kids": _style("Kids", "friendly kids cartoon comic, bright and simple"),
            "manga": _style("Manga", "black and white manga ink, screentones, dramatic angles", creator=True),
            "superhero": _style("Superhero", "bold superhero comic, halftone dots, dynamic action", creator=True),
            "noir": _style("Noir", "dark noir comic, heavy shadows, moody detective feel", creator=True),
        },
    },
    # --- continue-build 13 (Dec 15, 2026) ---
    "meal_planner": {
        "label": "AI Meal Planner",
        "feature": "meal_planner_maker",
        "media": "text",
        "blurb": "A day-by-day meal plan with a combined grocery list.",
    },
    "travel_plan": {
        "label": "AI Travel Itinerary Maker",
        "feature": "travel_plan_maker",
        "media": "text",
        "blurb": "A day-by-day trip plan with food ideas and a packing checklist.",
    },
    "gift_ideas": {
        "label": "AI Gift Idea Maker",
        "feature": "gift_ideas_maker",
        "media": "text",
        "blurb": "Gift ideas for any person, occasion, and budget — with a card line.",
    },
    "bedtime_story": {
        "label": "AI Bedtime Story Maker",
        "feature": "bedtime_story_maker",
        "media": "text",
        "blurb": "A gentle read-aloud bedtime story with a calming ending.",
    },
    # --- continue-build 14 (Dec 15, 2026) ---
    "affirmation": {
        "label": "AI Affirmation + Motivation Maker",
        "feature": "affirmation_maker",
        "media": "text",
        "blurb": "Affirmations for your goal, plus a daily practice line.",
    },
    "joke": {
        "label": "AI Joke Maker",
        "feature": "joke_maker",
        "media": "text",
        "blurb": "Clean, family-friendly jokes on any topic.",
    },
    "cosmic_reading": {
        "label": "AI Cosmic Reading Maker",
        "feature": "cosmic_reading_maker",
        "media": "text",
        "blurb": "A Galaxy horoscope-style reading for your sign — entertainment only.",
    },
    "movie_poster": {
        "label": "AI Movie Poster Maker",
        "feature": "movie_poster_maker",
        "media": "image",
        "blurb": "A portrait movie poster with your title and tagline baked in.",
        "prompt_tail": "cinematic movie poster artwork, portrait orientation, one striking central scene, dramatic lighting, empty space at the top for the title and at the bottom for a tagline, no text in image",
        "default_style": "galaxy",
        "size": (512, 768),
        "aspect": "2:3",
        "styles": {
            "galaxy": _style("Galaxy", "violet nebula and glowing stars, cosmic blockbuster energy"),
            "action": _style("Action", "explosive action movie energy, dynamic hero pose, bold colors"),
            "comedy": _style("Comedy", "bright funny comedy poster, playful expressions, cheerful colors"),
            "horror": _style("Horror", "dark horror atmosphere, eerie fog, unsettling shadows", creator=True),
            "noir": _style("Noir", "black and white film noir, venetian blind shadows, moody detective feel", creator=True),
            "retro": _style("Retro", "retro 80s movie poster art, chrome and sunset gradient", creator=True),
        },
    },
    "album_cover": {
        "label": "AI Album Cover Maker",
        "feature": "album_cover_maker",
        "media": "image",
        "blurb": "Square album art with your artist name and album title baked in.",
        "prompt_tail": "music album cover artwork, square composition, one striking central image, bold and iconic, empty space at the top for the artist name and at the bottom for the album title, no text in image",
        "default_style": "galaxy",
        "styles": {
            "galaxy": _style("Galaxy", "violet nebula and cyan starlight, cosmic album art"),
            "pop": _style("Pop", "bright pop album art, glossy colors, star energy"),
            "rock": _style("Rock", "gritty rock album art, dramatic stage lighting, raw energy"),
            "jazz": _style("Jazz", "smooth jazz album art, smoky club, warm brass tones", creator=True),
            "hip_hop": _style("Hip-Hop", "bold hip-hop album art, street style, strong contrast", creator=True),
            "metal": _style("Metal", "dark heavy metal album art, fire and steel, epic scale", creator=True),
            "vintage": _style("Vintage", "vintage vinyl album art, warm retro tones, classic typography feel", creator=True),
        },
    },
    # --- continue-build 15 (Dec 15, 2026) ---
    "quiz_trivia": {
        "label": "AI Quiz + Trivia Maker",
        "feature": "quiz_trivia_maker",
        "media": "text",
        "blurb": "A game-night trivia set on any topic, answer key included.",
    },
    "riddle": {
        "label": "AI Riddle Maker",
        "feature": "riddle_maker",
        "media": "text",
        "blurb": "Riddles to ask out loud — answers stay at the end.",
    },
    "speech_writer": {
        "label": "AI Speech + Toast Writer",
        "feature": "speech_writer_maker",
        "media": "text",
        "blurb": "A ready-to-read speech or toast for your occasion.",
    },
    "product_description": {
        "label": "AI Product Description Maker",
        "feature": "product_description_maker",
        "media": "text",
        "blurb": "Listing copy with benefits, keywords, and a call to action.",
    },
    "voice_lines": {
        "label": "AI Character Voice Lines Maker",
        "feature": "voice_lines_maker",
        "media": "audio",
        "blurb": "AI-written character lines spoken aloud into an MP3.",
    },
    # --- continue-build 16 (Dec 15, 2026) ---
    "cover_letter": {
        "label": "AI Cover Letter Maker",
        "feature": "cover_letter_maker",
        "media": "text",
        "blurb": "A draft cover letter for the job you want — review, then send it yourself.",
    },
    "email_writer": {
        "label": "AI Email Writer",
        "feature": "email_writer_maker",
        "media": "text",
        "blurb": "Subject lines plus a draft email for any situation — never sent for you.",
    },
    "story_blurb": {
        "label": "AI Story Title + Blurb Maker",
        "feature": "story_blurb_maker",
        "media": "text",
        "blurb": "Title options, a back-cover blurb, and a tagline for your story.",
    },
    "workout_playlist": {
        "label": "AI Workout Playlist Maker",
        "feature": "workout_playlist_maker",
        "media": "text",
        "blurb": "Playlist ideas matched to your workout energy — search them in your music app.",
    },
    "trading_card": {
        "label": "AI Trading Card Maker",
        "feature": "trading_card_maker",
        "media": "image",
        "blurb": "A collectible-style trading card with your character name and power baked in.",
        "prompt_tail": "collectible trading card artwork, portrait orientation, one heroic central character, ornate glowing card frame border, empty banner space at the top for the card name and at the bottom for the power line, no text in image",
        "default_style": "galaxy",
        "size": (512, 768),
        "aspect": "2:3",
        "styles": {
            "galaxy": _style("Galaxy", "violet nebula and glowing stars, cosmic trading card art"),
            "anime": _style("Anime", "anime illustration style, vibrant, clean line art"),
            "superhero": _style("Superhero", "bold superhero comic art, halftone dots, dynamic pose"),
            "holographic": _style("Holographic", "holographic foil sheen, rainbow chrome reflections, premium rare card", creator=True),
            "retro": _style("Retro", "retro vintage trading card art, warm aged tones, classic border", creator=True),
        },
    },
    # --- continue-build 17 (Dec 15, 2026) ---
    "thank_you_note": {
        "label": "AI Thank-You Note Writer",
        "feature": "thank_you_note_maker",
        "media": "text",
        "blurb": "A heartfelt draft thank-you note — review it, then send it yourself.",
    },
    "invitation": {
        "label": "AI Invitation Wording Maker",
        "feature": "invitation_maker",
        "media": "text",
        "blurb": "Invitation wording options with an RSVP line — draft only, nothing sent.",
    },
    "social_bio": {
        "label": "AI Social Bio Maker",
        "feature": "social_bio_maker",
        "media": "text",
        "blurb": "Short profile bio options for your socials — nothing is posted for you.",
    },
    "username_gen": {
        "label": "AI Username Generator",
        "feature": "username_gen_maker",
        "media": "text",
        "blurb": "Username ideas matched to your vibe — availability is not checked.",
    },
    "chapter_outline": {
        "label": "AI Chapter Outline Maker",
        "feature": "chapter_outline_maker",
        "media": "text",
        "blurb": "A chapter-by-chapter outline with hooks for your story.",
    },
    "dialogue_scene": {
        "label": "AI Character Dialogue Scene Maker",
        "feature": "dialogue_scene_maker",
        "media": "text",
        "blurb": "A dialogue scene between your characters, ready to drop into your story.",
    },
    # --- continue-build 18 (Dec 15, 2026) ---
    "apology_letter": {
        "label": "AI Apology Letter Writer",
        "feature": "apology_letter_maker",
        "media": "text",
        "blurb": "A sincere draft apology that owns the mistake — review it, then send it yourself.",
    },
    "congrats_message": {
        "label": "AI Congratulations Message Maker",
        "feature": "congrats_message_maker",
        "media": "text",
        "blurb": "Congratulations message options for their big moment — drafts only, nothing sent.",
    },
    "welcome_message": {
        "label": "AI Welcome Message Maker",
        "feature": "welcome_message_maker",
        "media": "text",
        "blurb": "Warm welcome message options for your team, group, or guests — drafts only.",
    },
    "event_description": {
        "label": "AI Event Description Maker",
        "feature": "event_description_maker",
        "media": "text",
        "blurb": "A listing-style event description with highlights — draft only, nothing published.",
    },
    "character_backstory": {
        "label": "AI Character Backstory Maker",
        "feature": "character_backstory_maker",
        "media": "text",
        "blurb": "Origin, wound, gift, secret, and hook — a full backstory for your character.",
    },
    "world_lore": {
        "label": "AI World Lore Entry Maker",
        "feature": "world_lore_maker",
        "media": "text",
        "blurb": "A lore entry for your world — places, factions, artifacts, creatures, legends.",
    },
    # --- continue-build 19 (Dec 15, 2026) ---
    "farewell_message": {
        "label": "AI Farewell / Goodbye Message Maker",
        "feature": "farewell_message_maker",
        "media": "text",
        "blurb": "A kind draft goodbye that thanks people — review it, then send it yourself.",
    },
    "get_well_message": {
        "label": "AI Get-Well Message Maker",
        "feature": "get_well_message_maker",
        "media": "text",
        "blurb": "Get-well message options to lift their spirits — drafts only, nothing sent.",
    },
    "holiday_greeting": {
        "label": "AI Holiday Greeting Writer",
        "feature": "holiday_greeting_maker",
        "media": "text",
        "blurb": "Holiday greeting options for cards and messages — drafts only, nothing sent.",
    },
    "new_year_transition": {
        "label": "New Year Transition Maker",
        "feature": "holiday_greeting_maker",
        "media": "image",
        "blurb": "Goodbye 2026 and Welcome 2027 galaxy cards and clips — download every result.",
    },
    "review_helper": {
        "label": "AI Review Writer Helper",
        "feature": "review_helper_maker",
        "media": "text",
        "blurb": "Turn your own experience into a clear draft review — nothing is posted for you.",
    },
    "faq_generator": {
        "label": "AI FAQ Generator",
        "feature": "faq_generator_maker",
        "media": "text",
        "blurb": "Question-and-answer pairs for your product or topic — draft only, check the facts.",
    },
    "mission_statement": {
        "label": "AI Mission Statement Maker",
        "feature": "mission_statement_maker",
        "media": "text",
        "blurb": "Mission statement options for your business or project — drafts only.",
    },
    # --- continue-build 20 (Dec 15, 2026) ---
    "slogan_tagline": {
        "label": "AI Slogan + Tagline Maker",
        "feature": "slogan_tagline_maker",
        "media": "text",
        "blurb": "Slogan and tagline options for your brand or project — drafts only.",
    },
    "birthday_message": {
        "label": "AI Birthday Message Maker",
        "feature": "birthday_message_maker",
        "media": "text",
        "blurb": "Birthday message options for cards and texts — drafts only, nothing sent.",
    },
    "study_flashcards": {
        "label": "AI Study Flashcards Maker",
        "feature": "study_flashcards_maker",
        "media": "text",
        "blurb": "Question-and-answer study cards for any topic — check them against your material.",
    },
    "packing_list": {
        "label": "AI Packing List Maker",
        "feature": "packing_list_maker",
        "media": "text",
        "blurb": "A grouped packing checklist for your trip — draft only, check the details.",
    },
    "habit_plan": {
        "label": "AI Habit Plan Maker",
        "feature": "habit_plan_maker",
        "media": "text",
        "blurb": "A small day-by-day plan to build a new habit — not medical advice.",
    },
    "newsletter_draft": {
        "label": "AI Newsletter Draft Maker",
        "feature": "newsletter_draft_maker",
        "media": "text",
        "blurb": "A draft newsletter issue with subject lines — nothing is sent or published.",
    },
    # --- continue-build 21 (Dec 15, 2026) ---
    "interview_prep": {
        "label": "AI Interview Prep Maker",
        "feature": "interview_prep_maker",
        "media": "text",
        "blurb": "Practice interview questions for a role — answer from your own real experience.",
    },
    "pros_cons": {
        "label": "AI Pros + Cons Maker",
        "feature": "pros_cons_maker",
        "media": "text",
        "blurb": "A clear pros-and-cons list for a decision — a thinking aid, not advice.",
    },
    "movie_picker": {
        "label": "AI Movie Night Picker",
        "feature": "movie_picker_maker",
        "media": "text",
        "blurb": "Movie picks for your mood — check the rating and where to watch yourself.",
    },
    "meeting_agenda": {
        "label": "AI Meeting Agenda Maker",
        "feature": "meeting_agenda_maker",
        "media": "text",
        "blurb": "A timed agenda draft for your meeting — nothing is sent or scheduled.",
    },
    "elevator_pitch": {
        "label": "AI Elevator Pitch Maker",
        "feature": "elevator_pitch_maker",
        "media": "text",
        "blurb": "Short pitch options for your project — drafts only, check every claim.",
    },
    "icebreaker": {
        "label": "AI Icebreaker Questions Maker",
        "feature": "icebreaker_maker",
        "media": "text",
        "blurb": "Questions to get any group talking — keep it kind, anyone can pass.",
    },
    # --- continue-build 22 (Dec 15, 2026) ---
    "book_picker": {
        "label": "AI Book Picker",
        "feature": "book_picker_maker",
        "media": "text",
        "blurb": "Book picks for your mood — check content notes and where to get one yourself.",
    },
    "study_plan": {
        "label": "AI Study Plan Maker",
        "feature": "study_plan_maker",
        "media": "text",
        "blurb": "A session-by-session study plan for any topic — check it against your material.",
    },
    "date_ideas": {
        "label": "AI Date Ideas Maker",
        "feature": "date_ideas_maker",
        "media": "text",
        "blurb": "Date ideas for any occasion — check opening hours and prices yourself.",
    },
    "scavenger_hunt": {
        "label": "AI Scavenger Hunt Maker",
        "feature": "scavenger_hunt_maker",
        "media": "text",
        "blurb": "Clues and an answer key for a hunt — stay in safe, allowed areas.",
    },
    "magic_spell": {
        "label": "AI Magic Spell Maker",
        "feature": "magic_spell_maker",
        "media": "text",
        "blurb": "Fictional spells for your characters and worlds — names, incantations, limits.",
    },
    "ad_copy": {
        "label": "AI Ad Copy Maker",
        "feature": "ad_copy_maker",
        "media": "text",
        "blurb": "Headline and ad copy options for your product — drafts only, check every claim.",
    },
    # --- continue-build 23 (Dec 15, 2026) ---
    "magic_item": {
        "label": "AI Magic Item Maker",
        "feature": "magic_item_maker",
        "media": "text",
        "blurb": "Fictional magic items for your characters and worlds — powers, limits, lore.",
    },
    "video_script": {
        "label": "AI Video Script Maker",
        "feature": "video_script_maker",
        "media": "text",
        "blurb": "A section-by-section video script draft — check every claim, nothing is posted.",
    },
    "podcast_outline": {
        "label": "AI Podcast Outline Maker",
        "feature": "podcast_outline_maker",
        "media": "text",
        "blurb": "An episode outline with segments and questions — draft only, nothing is published.",
    },
    "journal_prompts": {
        "label": "AI Journal Prompts Maker",
        "feature": "journal_prompts_maker",
        "media": "text",
        "blurb": "Journal prompts for any theme — writing starters, not therapy.",
    },
    "lesson_plan": {
        "label": "AI Lesson Plan Maker",
        "feature": "lesson_plan_maker",
        "media": "text",
        "blurb": "A lesson plan with timed activities — check it against your curriculum.",
    },
    "quest_maker": {
        "label": "AI Quest Maker",
        "feature": "quest_maker_maker",
        "media": "text",
        "blurb": "Fictional quests for your hero and world — goals, twists, and rewards.",
    },
    # --- continue-build 24 (Dec 15, 2026) ---
    "press_release": {
        "label": "AI Press Release Maker",
        "feature": "press_release_maker",
        "media": "text",
        "blurb": "A press release draft for your announcement — check every fact, nothing is sent.",
    },
    "debate_prep": {
        "label": "AI Debate Prep Maker",
        "feature": "debate_prep_maker",
        "media": "text",
        "blurb": "Debate points and rebuttals to practice with — check every fact yourself.",
    },
    "wedding_vows": {
        "label": "AI Wedding Vows Maker",
        "feature": "wedding_vows_maker",
        "media": "text",
        "blurb": "Wedding vow options from your story — drafts to make your own.",
    },
    "garden_plan": {
        "label": "AI Garden Plan Maker",
        "feature": "garden_plan_maker",
        "media": "text",
        "blurb": "A planting plan for your space — check your local climate and season.",
    },
    "comic_script": {
        "label": "AI Comic Script Maker",
        "feature": "comic_script_maker",
        "media": "text",
        "blurb": "A panel-by-panel comic script draft — dialogue, captions, and art notes.",
    },
    "vocabulary_builder": {
        "label": "AI Vocabulary Builder",
        "feature": "vocabulary_builder_maker",
        "media": "text",
        "blurb": "Words with meanings and example sentences — a study aid, check a dictionary.",
    },
    # --- continue-build 25 (Dec 15, 2026) ---
    "grant_proposal": {
        "label": "AI Grant Proposal Maker",
        "feature": "grant_proposal_maker",
        "media": "text",
        "blurb": "A grant proposal draft for your project — check eligibility, nothing is submitted.",
    },
    "book_club": {
        "label": "AI Book Club Maker",
        "feature": "book_club_maker",
        "media": "text",
        "blurb": "Book club discussion questions — expect spoilers, check book details yourself.",
    },
    "pet_care_plan": {
        "label": "AI Pet Care Plan Maker",
        "feature": "pet_care_plan_maker",
        "media": "text",
        "blurb": "A care routine for your pet — general ideas only, not vet advice.",
    },
    "puzzle_maker": {
        "label": "AI Puzzle Maker",
        "feature": "puzzle_maker_maker",
        "media": "text",
        "blurb": "Word and logic puzzles with answers — check every answer before you share.",
    },
    "tongue_twister": {
        "label": "AI Tongue Twister Maker",
        "feature": "tongue_twister_maker",
        "media": "text",
        "blurb": "Clean tongue twisters to practice — start slowly, then speed up.",
    },
    "time_capsule": {
        "label": "AI Time Capsule Maker",
        "feature": "time_capsule_maker",
        "media": "text",
        "blurb": "A time capsule item list and letter prompts — a draft, nothing is sealed.",
    },
    # --- continue-build 26 (Dec 15, 2026) ---
    "bucket_list": {
        "label": "AI Bucket List Maker",
        "feature": "bucket_list_maker",
        "media": "text",
        "blurb": "Bucket list ideas with first steps — a draft, nothing is booked.",
    },
    "meditation": {
        "label": "AI Guided Meditation Maker",
        "feature": "meditation_maker",
        "media": "text",
        "blurb": "A guided meditation script to relax with — not medical care or therapy.",
    },
    "magic_trick": {
        "label": "AI Magic Trick Maker",
        "feature": "magic_trick_maker",
        "media": "text",
        "blurb": "Safe magic tricks with props and secret moves — practice before you perform.",
    },
    "board_game": {
        "label": "AI Board Game Maker",
        "feature": "board_game_maker",
        "media": "text",
        "blurb": "A board game draft with goal, turns, and winning rules — playtest it first.",
    },
    "hashtag_gen": {
        "label": "AI Hashtag Maker",
        "feature": "hashtag_gen_maker",
        "media": "text",
        "blurb": "Hashtag ideas for your post — a draft, nothing is posted.",
    },
    "fundraiser": {
        "label": "AI Fundraiser Maker",
        "feature": "fundraiser_maker",
        "media": "text",
        "blurb": "Fundraiser campaign steps for your cause — a draft, no money is collected.",
    },
    # --- continue-build 27 (Dec 15, 2026) ---
    "business_plan": {
        "label": "AI Business Plan Maker",
        "feature": "business_plan_maker",
        "media": "text",
        "blurb": "A business plan draft for your idea — not financial or legal advice, check real costs.",
    },
    "coding_challenge": {
        "label": "AI Coding Challenge Maker",
        "feature": "coding_challenge_maker",
        "media": "text",
        "blurb": "Coding challenges with examples and hints — practice draft, check every solution.",
    },
    "phrasebook": {
        "label": "AI Phrasebook Maker",
        "feature": "phrasebook_maker",
        "media": "text",
        "blurb": "Useful phrases in another language — a draft, check translations before you rely on them.",
    },
    "science_experiment": {
        "label": "AI Science Experiment Maker",
        "feature": "science_experiment_maker",
        "media": "text",
        "blurb": "Safe science experiments to try — adult supervision required, safe materials only.",
    },
    "art_challenge": {
        "label": "AI Art Challenge Maker",
        "feature": "art_challenge_maker",
        "media": "text",
        "blurb": "Art challenge prompts for your theme — draft ideas, make original work.",
    },
    "dance_routine": {
        "label": "AI Dance Routine Maker",
        "feature": "dance_routine_maker",
        "media": "text",
        "blurb": "A dance routine step by step — warm up first and stop if anything hurts.",
    },
    # --- continue-build 28 (Dec 15, 2026) ---
    "craft_project": {
        "label": "AI Craft Project Maker",
        "feature": "craft_project_maker",
        "media": "text",
        "blurb": "Craft projects with materials and steps — draft ideas, use safe tools.",
    },
    "superhero": {
        "label": "AI Superhero Maker",
        "feature": "superhero_maker",
        "media": "text",
        "blurb": "An original superhero with powers and a motto — invent your own hero.",
    },
    "mocktail": {
        "label": "AI Mocktail Maker",
        "feature": "mocktail_maker",
        "media": "text",
        "blurb": "Alcohol-free mocktail recipes — check allergies and wash fresh fruit.",
    },
    "fortune_cookie": {
        "label": "AI Fortune Cookie Maker",
        "feature": "fortune_cookie_maker",
        "media": "text",
        "blurb": "Fortune cookie messages for fun — not predictions or advice.",
    },
    "camping_guide": {
        "label": "AI Camping Guide Maker",
        "feature": "camping_guide_maker",
        "media": "text",
        "blurb": "A camping guide with tips — check weather and park rules, leave no trace.",
    },
    "compliment": {
        "label": "AI Compliment Maker",
        "feature": "compliment_maker",
        "media": "text",
        "blurb": "Kind compliments to share — only say what is true, respect boundaries.",
    },
    # --- continue-build 29 (Dec 15, 2026) ---
    "picnic_plan": {
        "label": "AI Picnic Plan Maker",
        "feature": "picnic_plan_maker",
        "media": "text",
        "blurb": "A picnic plan with food and fun ideas — check weather, food safety, and allergies.",
    },
    "stargazing": {
        "label": "AI Stargazing Maker",
        "feature": "stargazing_maker",
        "media": "text",
        "blurb": "A stargazing guide with sky targets — check clouds and a local sky chart first.",
    },
    "photo_challenge": {
        "label": "AI Photo Challenge Maker",
        "feature": "photo_challenge_maker",
        "media": "text",
        "blurb": "Photo challenge prompts for your theme — ask permission, respect private property.",
    },
    "kindness_challenge": {
        "label": "AI Kindness Challenge Maker",
        "feature": "kindness_challenge_maker",
        "media": "text",
        "blurb": "Kindness challenge acts to brighten a day — keep them safe, welcome, and boundary-respecting.",
    },
    "karaoke_night": {
        "label": "AI Karaoke Night Maker",
        "feature": "karaoke_night_maker",
        "media": "text",
        "blurb": "A karaoke night plan with rounds and song picks — no lyrics, take turns, mind the volume.",
    },
    "puppet_show": {
        "label": "AI Puppet Show Maker",
        "feature": "puppet_show_maker",
        "media": "text",
        "blurb": "An original puppet show with scenes and lines — invent your own characters, use safe props.",
    },
    # --- continue-build 30 (Dec 15, 2026) ---
    "party_plan": {
        "label": "AI Party Plan Maker",
        "feature": "party_plan_maker",
        "media": "text",
        "blurb": "A party plan with food, games, and timing — check allergies, mind neighbors and venue rules.",
    },
    "campfire_story": {
        "label": "AI Campfire Story Maker",
        "feature": "campfire_story_maker",
        "media": "text",
        "blurb": "An original campfire story in beats — invent your own tale, practice fire safety.",
    },
    "treasure_map": {
        "label": "AI Treasure Map Maker",
        "feature": "treasure_map_maker",
        "media": "text",
        "blurb": "Treasure map clues for a hunt — safe, familiar places only, ask permission first.",
    },
    "robot_design": {
        "label": "AI Robot Design Maker",
        "feature": "robot_design_maker",
        "media": "text",
        "blurb": "A fictional robot design with features — build nothing unsafe, get adult help for tools.",
    },
    "game_night": {
        "label": "AI Game Night Maker",
        "feature": "game_night_maker",
        "media": "text",
        "blurb": "A game night plan with rounds — take turns, keep it friendly, mind the volume.",
    },
    "lullaby": {
        "label": "AI Lullaby Maker",
        "feature": "lullaby_maker",
        "media": "text",
        "blurb": "An original lullaby in verses — copy no existing song, sing it softly.",
    },
    # --- continue-build 31 (Dec 15, 2026) ---
    "talent_show": {
        "label": "AI Talent Show Maker",
        "feature": "talent_show_maker",
        "media": "text",
        "blurb": "A talent show lineup with acts — cheer everyone, keep acts safe and kind.",
    },
    "sleepover_plan": {
        "label": "AI Sleepover Plan Maker",
        "feature": "sleepover_plan_maker",
        "media": "text",
        "blurb": "A sleepover plan with snacks and games — check allergies, set a lights-out time.",
    },
    "snow_day_plan": {
        "label": "AI Snow Day Plan Maker",
        "feature": "snow_day_plan_maker",
        "media": "text",
        "blurb": "Snow day ideas indoors and out — dress warm, watch for ice, come in to warm up.",
    },
    "treehouse_design": {
        "label": "AI Treehouse Design Maker",
        "feature": "treehouse_design_maker",
        "media": "text",
        "blurb": "A fictional treehouse design with features — build nothing unsafe, adult help for heights.",
    },
    "secret_handshake": {
        "label": "AI Secret Handshake Maker",
        "feature": "secret_handshake_maker",
        "media": "text",
        "blurb": "A secret handshake in moves — keep it gentle, include everyone who wants in.",
    },
    "parade_plan": {
        "label": "AI Parade Plan Maker",
        "feature": "parade_plan_maker",
        "media": "text",
        "blurb": "A parade plan with floats and timing — check permits, road safety, and weather.",
    },
    # --- continue-build 32 (Dec 15, 2026) ---
    "beach_day_plan": {
        "label": "AI Beach Day Plan Maker",
        "feature": "beach_day_plan_maker",
        "media": "text",
        "blurb": "Beach day ideas with shade and snacks — sunscreen on, swim where a lifeguard watches.",
    },
    "blanket_fort": {
        "label": "AI Blanket Fort Maker",
        "feature": "blanket_fort_maker",
        "media": "text",
        "blurb": "A blanket fort design with cozy corners — keep exits clear, no candles or heaters inside.",
    },
    "lemonade_stand": {
        "label": "AI Lemonade Stand Maker",
        "feature": "lemonade_stand_maker",
        "media": "text",
        "blurb": "A lemonade stand plan with signs and setup — check local rules, adult help, wash hands.",
    },
    "kite_design": {
        "label": "AI Kite Design Maker",
        "feature": "kite_design_maker",
        "media": "text",
        "blurb": "A fictional kite design with colors and tail — fly away from power lines and roads.",
    },
    "rain_day_plan": {
        "label": "AI Rain Day Plan Maker",
        "feature": "rain_day_plan_maker",
        "media": "text",
        "blurb": "Rainy day ideas indoors and out — stay inside during thunder, keep floors dry.",
    },
    "club_rules": {
        "label": "AI Club Rules Maker",
        "feature": "club_rules_maker",
        "media": "text",
        "blurb": "Kind club rules everyone agrees on — include everyone, review them together.",
    },
    # --- continue-build 33 (Dec 16, 2026) ---
    "snow_globe": {
        "label": "AI Snow Globe Maker",
        "feature": "snow_globe_maker",
        "media": "text",
        "blurb": "A fictional snow globe design with a tiny scene — glass breaks, handle real globes with care.",
    },
    "paper_airplane": {
        "label": "AI Paper Airplane Maker",
        "feature": "paper_airplane_maker",
        "media": "text",
        "blurb": "A paper airplane design with folds and wings — never throw at faces, mind breakable things.",
    },
    "fortune_teller": {
        "label": "AI Fortune Teller Maker",
        "feature": "fortune_teller_maker",
        "media": "text",
        "blurb": "Kind paper fortune teller fortunes — just for fun, not real predictions, anyone can pass.",
    },
    "magic_potion": {
        "label": "AI Magic Potion Maker",
        "feature": "magic_potion_maker",
        "media": "text",
        "blurb": "A fictional magic potion recipe for pretend play — never drink it, no real chemicals.",
    },
    "dragon_egg": {
        "label": "AI Dragon Egg Maker",
        "feature": "dragon_egg_maker",
        "media": "text",
        "blurb": "A fictional dragon egg design with scales and glow — pretend only, leave real eggs alone.",
    },
    "secret_code": {
        "label": "AI Secret Code Maker",
        "feature": "secret_code_maker",
        "media": "text",
        "blurb": "A fun secret code for friends — not real security, never use it for passwords.",
    },
    "workout_plan": {
        "label": "AI Workout Plan Maker",
        "feature": "workout_plan_maker",
        "media": "text",
        "blurb": "A weekly workout plan for your goal, level, and equipment.",
    },
    "resume": {
        "label": "AI Resume Helper",
        "feature": "resume_helper",
        "media": "text",
        "blurb": "Turn your experience into a polished resume summary and bullets.",
    },
}

CAPTION_PLATFORMS = ("instagram", "tiktok", "facebook", "x", "youtube", "general")
CAPTION_TONES = ("funny", "inspiring", "bold", "chill", "hype", "heartfelt")
STORY_GENRES = (
    "fantasy", "sci-fi", "mystery", "romance", "horror", "comedy",
    "adventure", "kids", "superhero", "slice-of-life",
)
NAME_CATEGORIES = ("business", "character", "world", "band", "channel", "pet", "app")
PROMPT_TARGETS = ("image", "video", "story", "music")
#: Poem forms: Starter forms vs Creator-only forms (makers_full).
POEM_FORMS = ("free_verse", "haiku", "kids_rhyme", "sonnet", "rap", "song_lyrics")
POEM_CREATOR_FORMS = ("sonnet", "rap", "song_lyrics")
POEM_MOODS = ("heartfelt", "funny", "romantic", "inspiring", "spooky", "celebration", "calm")
#: Recipe options: Creator-only diets need makers_full.
RECIPE_CUISINES = (
    "any", "american", "italian", "mexican", "asian", "indian",
    "mediterranean", "southern", "dessert", "breakfast",
)
RECIPE_DIETS = ("none", "vegetarian", "vegan", "keto", "gluten_free", "dairy_free")
RECIPE_CREATOR_DIETS = ("keto", "gluten_free", "dairy_free")
#: Workout options: advanced level needs makers_full.
WORKOUT_GOALS = ("build_muscle", "lose_weight", "get_fit", "strength", "endurance")
WORKOUT_LEVELS = ("beginner", "intermediate", "advanced")
WORKOUT_CREATOR_LEVELS = ("advanced",)
WORKOUT_EQUIPMENT = ("none", "dumbbells", "full_gym")
#: Resume styles: creative needs makers_full.
RESUME_STYLES = ("professional", "modern", "creative")
RESUME_CREATOR_STYLES = ("creative",)
#: Translator (build 11): code -> display label. Poetic/slang tones
#: need makers_full, same pattern as poem forms / recipe diets.
TRANSLATE_LANGUAGES = {
    "spanish": "Spanish", "french": "French", "german": "German",
    "italian": "Italian", "portuguese": "Portuguese", "dutch": "Dutch",
    "russian": "Russian", "arabic": "Arabic", "hindi": "Hindi",
    "chinese": "Chinese (Simplified)", "japanese": "Japanese",
    "korean": "Korean", "turkish": "Turkish", "polish": "Polish",
    "vietnamese": "Vietnamese", "english": "English",
}
TRANSLATE_TONES = ("natural", "formal", "casual", "poetic", "slang")
TRANSLATE_CREATOR_TONES = ("poetic", "slang")
#: Daily AI Idea themes rotate by UTC weekday (Mon=0 .. Sun=6).
DAILY_IDEA_THEMES = (
    "a story or world to create",
    "art, design, or a maker creation",
    "music, voice, or audio",
    "a business, brand, or money-making project",
    "a game, app, or fun weekend build",
    "something for kids, family, or learning",
    "a phone theme, wallpaper, or personal upgrade",
)

#: Dream Journal (build 12): deep lens needs makers_full.
DREAM_LENSES = ("gentle", "symbolic", "practical", "deep")
DREAM_CREATOR_LENSES = ("deep",)
DREAM_MOODS = ("calm", "happy", "strange", "scary", "sad", "exciting", "confusing")
#: Presentation (build 12): investor audience + >8 slides need makers_full.
PRESENTATION_AUDIENCES = ("general", "business", "school", "investor")
PRESENTATION_CREATOR_AUDIENCES = ("investor",)
PRESENTATION_STARTER_MAX_SLIDES = 8
PRESENTATION_MAX_SLIDES = 12
#: Social Calendar (build 12): >7 days needs makers_full. Drafts only —
#: nothing is ever published externally by this maker.
SOCIAL_PLATFORMS = ("instagram", "tiktok", "facebook", "x", "youtube", "general")
SOCIAL_GOALS = ("grow", "sell", "educate", "entertain", "announce")
SOCIAL_STARTER_MAX_DAYS = 7
SOCIAL_MAX_DAYS = 14
#: Meal Planner (build 13): >3 days + keto/gluten_free/dairy_free
#: diets (RECIPE_CREATOR_DIETS) need makers_full.
MEAL_STARTER_MAX_DAYS = 3
MEAL_MAX_DAYS = 7
#: Travel Itinerary (build 13): >3 days + packed pace need makers_full.
#: Ideas only — no live prices/hours/availability, nothing booked.
TRAVEL_PACES = ("relaxed", "balanced", "packed")
TRAVEL_CREATOR_PACES = ("packed",)
TRAVEL_STARTER_MAX_DAYS = 3
TRAVEL_MAX_DAYS = 7
#: Gift Ideas (build 13): luxury budget needs makers_full.
#: Ideas only — nothing is bought or ordered.
GIFT_OCCASIONS = (
    "birthday", "holiday", "thank_you", "anniversary",
    "just_because", "baby_shower", "graduation", "housewarming",
)
GIFT_BUDGETS = ("under_25", "25_to_50", "50_to_100", "luxury")
GIFT_CREATOR_BUDGETS = ("luxury",)
GIFT_BUDGET_LABELS = {
    "under_25": "under $25", "25_to_50": "$25 to $50",
    "50_to_100": "$50 to $100", "luxury": "luxury (over $100)",
}
#: Bedtime Story (build 13): long length needs makers_full.
BEDTIME_AGE_GROUPS = ("toddler", "kids", "older_kids")
BEDTIME_MOODS = ("cozy", "magical", "funny", "brave", "sleepy")
BEDTIME_LENGTHS = ("short", "medium", "long")
BEDTIME_CREATOR_LENGTHS = ("long",)
#: Affirmations (build 14): >10 needs makers_full. Motivational
#: only — not medical or therapy advice; meta says so.
AFFIRMATION_THEMES = (
    "confidence", "calm", "gratitude", "motivation",
    "self_love", "success", "courage", "focus",
)
AFFIRMATION_STARTER_MAX = 10
AFFIRMATION_MAX = 30
#: Jokes (build 14): gentle_roast style + >5 needs makers_full.
#: Clean and family-friendly in every style.
JOKE_STYLES = ("dad", "clean", "knock_knock", "puns", "gentle_roast")
JOKE_CREATOR_STYLES = ("gentle_roast",)
JOKE_STARTER_MAX = 5
JOKE_MAX = 10
#: Cosmic Reading (build 14): this_month needs makers_full.
#: Entertainment only — not a prediction and not advice.
COSMIC_SIGNS = (
    "aries", "taurus", "gemini", "cancer", "leo", "virgo",
    "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces",
)
COSMIC_FOCUSES = ("general", "love", "career", "money", "creativity", "friendship")
COSMIC_TIMEFRAMES = ("today", "this_week", "this_month")
COSMIC_CREATOR_TIMEFRAMES = ("this_month",)
#: Quiz + Trivia (build 15): expert difficulty, mixed format, and
#: >5 questions need makers_full. Party/game trivia with an answer
#: key — distinct from the Learning Studio study quiz.
QUIZ_DIFFICULTIES = ("easy", "medium", "hard", "expert")
QUIZ_CREATOR_DIFFICULTIES = ("expert",)
QUIZ_FORMATS = ("multiple_choice", "true_false", "mixed")
QUIZ_CREATOR_FORMATS = ("mixed",)
QUIZ_STARTER_MAX = 5
QUIZ_MAX = 10
#: Riddles (build 15): logic style + >5 needs makers_full.
RIDDLE_STYLES = ("classic", "rhyme", "what_am_i", "logic")
RIDDLE_CREATOR_STYLES = ("logic",)
RIDDLE_STARTER_MAX = 5
RIDDLE_MAX = 10
#: Speech + Toast (build 15): keynote occasion + long length need
#: makers_full. A draft to personalize — meta says so.
SPEECH_OCCASIONS = (
    "birthday", "wedding_toast", "graduation", "retirement",
    "motivational", "thank_you", "keynote",
)
SPEECH_CREATOR_OCCASIONS = ("keynote",)
SPEECH_TONES = ("heartfelt", "funny", "formal", "inspiring")
SPEECH_LENGTHS = ("short", "medium", "long")
SPEECH_CREATOR_LENGTHS = ("long",)
#: Product Description (build 15): SEO platform needs makers_full.
#: Draft copy only — nothing is published or listed anywhere.
PRODUCT_PLATFORMS = ("general", "etsy", "amazon", "shopify", "social", "seo")
PRODUCT_CREATOR_PLATFORMS = ("seo",)
PRODUCT_TONES = ("bold", "friendly", "luxury", "playful", "professional")
#: Character Voice Lines (build 15): scary mood + >5 lines need
#: makers_full. Lines are written by the real text model, then
#: spoken by the real voice; no voice connected -> honest 503.
VOICE_LINE_MOODS = ("heroic", "villain", "funny", "cute", "wise", "scary")
VOICE_LINE_CREATOR_MOODS = ("scary",)
VOICE_LINE_STARTER_MAX = 5
VOICE_LINE_MAX = 8
#: Cover Letter (build 16): executive tone + long length need
#: makers_full. Draft only — nothing is sent or submitted.
COVER_LETTER_TONES = ("professional", "friendly", "bold", "executive")
COVER_LETTER_CREATOR_TONES = ("executive",)
COVER_LETTER_LENGTHS = ("short", "medium", "long")
COVER_LETTER_CREATOR_LENGTHS = ("long",)
#: Email Writer (build 16): persuasive tone + long length need
#: makers_full. Draft only — the maker never sends email.
EMAIL_TONES = ("professional", "friendly", "formal", "apologetic", "persuasive")
EMAIL_CREATOR_TONES = ("persuasive",)
EMAIL_LENGTHS = ("short", "medium", "long")
EMAIL_CREATOR_LENGTHS = ("long",)
#: Story Title + Blurb (build 16): cinematic style + >5 titles
#: need makers_full. Genres reuse STORY_GENRES.
BLURB_STYLES = ("epic", "mysterious", "romantic", "funny", "cinematic")
BLURB_CREATOR_STYLES = ("cinematic",)
BLURB_STARTER_MAX = 5
BLURB_MAX = 10
#: Workout Playlist (build 16): extreme energy + >10 tracks need
#: makers_full. Ideas only — nothing played/downloaded/added.
PLAYLIST_GENRES = ("mixed", "hip_hop", "rock", "pop", "electronic", "metal")
PLAYLIST_CREATOR_GENRES = ("metal",)
PLAYLIST_ENERGIES = ("low", "medium", "high", "extreme")
PLAYLIST_CREATOR_ENERGIES = ("extreme",)
PLAYLIST_STARTER_MAX = 10
PLAYLIST_MAX = 20
#: Trading Card (build 16): legendary rarity + holographic/retro
#: styles (in MAKERS) need makers_full.
CARD_RARITIES = ("common", "rare", "epic", "legendary")
CARD_CREATOR_RARITIES = ("legendary",)
#: Thank-You Note (build 17): poetic tone + long length need
#: makers_full. Draft only — nothing is sent.
THANK_YOU_TONES = ("heartfelt", "funny", "formal", "poetic")
THANK_YOU_CREATOR_TONES = ("poetic",)
THANK_YOU_LENGTHS = ("short", "medium", "long")
THANK_YOU_CREATOR_LENGTHS = ("long",)
#: Invitation Wording (build 17): luxury style + >3 wording
#: options need makers_full. Draft wording only — nothing is
#: sent or printed. (The flyer maker still makes invitation art.)
INVITE_OCCASIONS = (
    "birthday", "wedding", "baby_shower", "housewarming",
    "graduation", "party", "dinner", "holiday",
)
INVITE_STYLES = ("classic", "playful", "elegant", "galaxy", "luxury")
INVITE_CREATOR_STYLES = ("luxury",)
INVITE_STARTER_MAX = 3
INVITE_MAX = 5
#: Social Bio (build 17): linkedin platform + >5 bios need
#: makers_full. Drafts only — nothing is posted anywhere.
BIO_PLATFORMS = ("instagram", "tiktok", "x", "youtube", "general", "linkedin")
BIO_CREATOR_PLATFORMS = ("linkedin",)
BIO_TONES = ("bold", "funny", "professional", "inspiring", "heartfelt")
BIO_STARTER_MAX = 5
BIO_MAX = 10
#: Username Generator (build 17): aesthetic style + >10 ideas
#: need makers_full. Ideas only — availability on any platform
#: is NOT checked; meta says so.
USERNAME_STYLES = ("cool", "cute", "gaming", "professional", "aesthetic")
USERNAME_CREATOR_STYLES = ("aesthetic",)
USERNAME_STARTER_MAX = 10
USERNAME_MAX = 20
#: Chapter Outline (build 17): mystery_box style + >8 chapters
#: need makers_full. Genres reuse STORY_GENRES.
OUTLINE_STYLES = ("classic", "twisty", "epic", "mystery_box")
OUTLINE_CREATOR_STYLES = ("mystery_box",)
OUTLINE_STARTER_MAX = 8
OUTLINE_MAX = 15
#: Dialogue Scene (build 17): dramatic mood + long length need
#: makers_full. Genres reuse STORY_GENRES.
DIALOGUE_MOODS = ("heartfelt", "funny", "tense", "romantic", "dramatic")
DIALOGUE_CREATOR_MOODS = ("dramatic",)
DIALOGUE_LENGTHS = ("short", "medium", "long")
DIALOGUE_CREATOR_LENGTHS = ("long",)
#: Apology Letter (build 18): poetic tone + long length need
#: makers_full. Draft only — nothing is sent.
APOLOGY_TONES = ("sincere", "professional", "light", "poetic")
APOLOGY_CREATOR_TONES = ("poetic",)
APOLOGY_LENGTHS = ("short", "medium", "long")
APOLOGY_CREATOR_LENGTHS = ("long",)
#: Congratulations (build 18): milestone occasion + >3 options
#: need makers_full. Drafts only — nothing is sent.
CONGRATS_OCCASIONS = (
    "general", "new_job", "promotion", "graduation", "wedding",
    "new_baby", "milestone",
)
CONGRATS_CREATOR_OCCASIONS = ("milestone",)
CONGRATS_TONES = ("heartfelt", "funny", "formal")
CONGRATS_STARTER_MAX = 3
CONGRATS_MAX = 5
#: Welcome Message (build 18): galaxy tone + >3 options need
#: makers_full. Drafts only — nothing is sent or posted.
WELCOME_AUDIENCES = ("team", "community", "customers", "guests", "family")
WELCOME_TONES = ("warm", "funny", "professional", "galaxy")
WELCOME_CREATOR_TONES = ("galaxy",)
WELCOME_STARTER_MAX = 3
WELCOME_MAX = 5
#: Event Description (build 18): luxury style + long length
#: need makers_full. Draft only — nothing is published/booked.
EVENT_STYLES = ("exciting", "professional", "family", "galaxy", "luxury")
EVENT_CREATOR_STYLES = ("luxury",)
EVENT_LENGTHS = ("short", "medium", "long")
EVENT_CREATOR_LENGTHS = ("long",)
#: Character Backstory (build 18): epic style + long length
#: need makers_full. Genres reuse STORY_GENRES.
BACKSTORY_STYLES = ("heroic", "tragic", "mysterious", "funny", "epic")
BACKSTORY_CREATOR_STYLES = ("epic",)
BACKSTORY_LENGTHS = ("short", "medium", "long")
BACKSTORY_CREATOR_LENGTHS = ("long",)
#: World Lore (build 18): era entry type + epic style need
#: makers_full. Genres reuse STORY_GENRES.
LORE_TYPES = ("place", "faction", "artifact", "creature", "legend", "era")
LORE_CREATOR_TYPES = ("era",)
LORE_STYLES = ("classic", "dark", "whimsical", "epic")
LORE_CREATOR_STYLES = ("epic",)
#: Farewell Message (build 19): poetic tone + long length need
#: makers_full. Draft only — nothing is sent.
FAREWELL_TONES = ("heartfelt", "funny", "professional", "poetic")
FAREWELL_CREATOR_TONES = ("poetic",)
FAREWELL_LENGTHS = ("short", "medium", "long")
FAREWELL_CREATOR_LENGTHS = ("long",)
#: Get-Well Message (build 19): galaxy tone + >3 options need
#: makers_full. Drafts only — nothing is sent; not medical advice.
GET_WELL_TONES = ("warm", "funny", "gentle", "galaxy")
GET_WELL_CREATOR_TONES = ("galaxy",)
GET_WELL_STARTER_MAX = 3
GET_WELL_MAX = 5
#: Holiday Greeting (build 19): galaxy_festival holiday + >3
#: options need makers_full. Drafts only — nothing is sent.
HOLIDAY_KINDS = (
    "christmas", "new_year", "thanksgiving", "halloween",
    "valentines", "general", "galaxy_festival",
)
HOLIDAY_CREATOR_KINDS = ("galaxy_festival",)
HOLIDAY_TONES = ("warm", "funny", "formal")
HOLIDAY_STARTER_MAX = 3
HOLIDAY_MAX = 5
#: Review Helper (build 19): detailed tone + long length need
#: makers_full. Draft only — nothing is posted; built only from
#: the user's own experience, never invented.
REVIEW_TONES = ("friendly", "honest", "funny", "detailed")
REVIEW_CREATOR_TONES = ("detailed",)
REVIEW_LENGTHS = ("short", "medium", "long")
REVIEW_CREATOR_LENGTHS = ("long",)
#: FAQ Generator (build 19): detailed style + >5 questions need
#: makers_full. Draft only — nothing is published.
FAQ_STYLES = ("friendly", "professional", "detailed")
FAQ_CREATOR_STYLES = ("detailed",)
FAQ_STARTER_MAX = 5
FAQ_MAX = 10
#: Mission Statement (build 19): galaxy style + >3 options need
#: makers_full. Drafts only — nothing is published.
MISSION_STYLES = ("bold", "warm", "professional", "galaxy")
MISSION_CREATOR_STYLES = ("galaxy",)
MISSION_STARTER_MAX = 3
MISSION_MAX = 5
#: Slogan + Tagline (build 20): galaxy style + >5 options need
#: makers_full. Drafts only — nothing is published.
SLOGAN_STYLES = ("bold", "friendly", "professional", "galaxy")
SLOGAN_CREATOR_STYLES = ("galaxy",)
SLOGAN_STARTER_MAX = 5
SLOGAN_MAX = 10
#: Birthday Message (build 20): galaxy tone + >3 options need
#: makers_full. Drafts only — nothing is sent.
BIRTHDAY_TONES = ("warm", "funny", "heartfelt", "galaxy")
BIRTHDAY_CREATOR_TONES = ("galaxy",)
BIRTHDAY_STARTER_MAX = 3
BIRTHDAY_MAX = 5
#: Study Flashcards (build 20): advanced level + >5 cards need
#: makers_full. Study aid only — check facts against material.
FLASHCARD_LEVELS = ("beginner", "intermediate", "advanced")
FLASHCARD_CREATOR_LEVELS = ("advanced",)
FLASHCARD_STARTER_MAX = 5
FLASHCARD_MAX = 10
#: Packing List (build 20): detailed style + >7 days need
#: makers_full. Draft only — check weather/documents/rules.
PACKING_STYLES = ("essentials", "standard", "family", "detailed")
PACKING_CREATOR_STYLES = ("detailed",)
PACKING_STARTER_MAX_DAYS = 7
PACKING_MAX_DAYS = 30
#: Habit Plan (build 20): intense pace + 30-day duration need
#: makers_full. Not medical advice.
HABIT_PACES = ("gentle", "steady", "intense")
HABIT_CREATOR_PACES = ("intense",)
HABIT_DURATIONS = ("7_days", "14_days", "30_days")
HABIT_CREATOR_DURATIONS = ("30_days",)
#: Newsletter Draft (build 20): galaxy tone + long length need
#: makers_full. Draft only — nothing is sent or published.
NEWSLETTER_TONES = ("friendly", "professional", "funny", "galaxy")
NEWSLETTER_CREATOR_TONES = ("galaxy",)
NEWSLETTER_LENGTHS = ("short", "medium", "long")
NEWSLETTER_CREATOR_LENGTHS = ("long",)
#: Interview Prep (build 21): senior level + >5 questions need
#: makers_full. Practice only — answer from real experience.
INTERVIEW_LEVELS = ("entry", "mid", "senior")
INTERVIEW_CREATOR_LEVELS = ("senior",)
INTERVIEW_STARTER_MAX = 5
INTERVIEW_MAX = 10
#: Pros + Cons (build 21): detailed style + >3 points a side
#: need makers_full. Thinking aid, not professional advice.
PROS_CONS_STYLES = ("balanced", "quick", "detailed")
PROS_CONS_CREATOR_STYLES = ("detailed",)
PROS_CONS_STARTER_MAX = 3
PROS_CONS_MAX = 5
#: Movie Night Picker (build 21): galaxy vibe + >3 picks need
#: makers_full. Availability/rating are not checked.
MOVIE_VIBES = ("cozy", "funny", "thrilling", "galaxy")
MOVIE_CREATOR_VIBES = ("galaxy",)
MOVIE_STARTER_MAX = 3
MOVIE_MAX = 5
#: Meeting Agenda (build 21): detailed style + >5 items need
#: makers_full. Draft only — nothing sent or scheduled.
AGENDA_STYLES = ("standard", "quick", "detailed")
AGENDA_CREATOR_STYLES = ("detailed",)
AGENDA_STARTER_MAX = 5
AGENDA_MAX = 10
#: Elevator Pitch (build 21): galaxy style + >3 options need
#: makers_full. Drafts only — check every claim.
PITCH_STYLES = ("bold", "friendly", "professional", "galaxy")
PITCH_CREATOR_STYLES = ("galaxy",)
PITCH_STARTER_MAX = 3
PITCH_MAX = 5
#: Icebreaker Questions (build 21): galaxy tone + >5 questions
#: need makers_full. Keep it kind; anyone can pass.
ICEBREAKER_TONES = ("fun", "friendly", "thoughtful", "galaxy")
ICEBREAKER_CREATOR_TONES = ("galaxy",)
ICEBREAKER_STARTER_MAX = 5
ICEBREAKER_MAX = 10
#: Book Picker (build 22): galaxy vibe + >3 picks need
#: makers_full. Availability/content notes are not checked.
BOOK_VIBES = ("cozy", "adventure", "mystery", "galaxy")
BOOK_CREATOR_VIBES = ("galaxy",)
BOOK_STARTER_MAX = 3
BOOK_MAX = 5
#: Study Plan (build 22): intense pace + >5 sessions need
#: makers_full. Study aid — check against course material.
STUDY_PACES = ("gentle", "steady", "intense")
STUDY_CREATOR_PACES = ("intense",)
STUDY_STARTER_MAX = 5
STUDY_MAX = 10
#: Date Ideas (build 22): galaxy style + >3 ideas need
#: makers_full. Hours/prices/booking are not checked.
DATE_STYLES = ("cozy", "fun", "adventurous", "galaxy")
DATE_CREATOR_STYLES = ("galaxy",)
DATE_STARTER_MAX = 3
DATE_MAX = 5
#: Scavenger Hunt (build 22): galaxy style + >5 clues need
#: makers_full. Safe, allowed areas only — no trespassing.
HUNT_STYLES = ("classic", "photo", "team", "galaxy")
HUNT_CREATOR_STYLES = ("galaxy",)
HUNT_STARTER_MAX = 5
HUNT_MAX = 10
#: Magic Spell (build 22): cosmic school + >3 spells need
#: makers_full. Fictional spells for stories and games only.
SPELL_SCHOOLS = ("fire", "ice", "nature", "cosmic")
SPELL_CREATOR_SCHOOLS = ("cosmic",)
SPELL_STARTER_MAX = 3
SPELL_MAX = 5
#: Ad Copy (build 22): galaxy tone + >3 options need
#: makers_full. Drafts only — nothing is published.
AD_TONES = ("bold", "friendly", "professional", "galaxy")
AD_CREATOR_TONES = ("galaxy",)
AD_STARTER_MAX = 3
AD_MAX = 5
#: Magic Item (build 23): legendary rarity + >3 items need
#: makers_full. Fictional items for stories and games only.
ITEM_RARITIES = ("common", "rare", "epic", "legendary")
ITEM_CREATOR_RARITIES = ("legendary",)
ITEM_STARTER_MAX = 3
ITEM_MAX = 5
#: Video Script (build 23): galaxy format + >5 sections need
#: makers_full. Draft only — nothing is posted.
VIDEO_FORMATS = ("tutorial", "review", "vlog", "galaxy")
VIDEO_CREATOR_FORMATS = ("galaxy",)
VIDEO_STARTER_MAX = 5
VIDEO_MAX = 10
#: Podcast Outline (build 23): galaxy style + >5 segments
#: need makers_full. Draft only — nothing is published.
PODCAST_STYLES = ("interview", "solo", "story", "galaxy")
PODCAST_CREATOR_STYLES = ("galaxy",)
PODCAST_STARTER_MAX = 5
PODCAST_MAX = 10
#: Journal Prompts (build 23): galaxy style + >5 prompts
#: need makers_full. Writing starters, not therapy.
JOURNAL_STYLES = ("reflective", "gratitude", "creative", "galaxy")
JOURNAL_CREATOR_STYLES = ("galaxy",)
JOURNAL_STARTER_MAX = 5
JOURNAL_MAX = 10
#: Lesson Plan (build 23): project style + >5 activities
#: need makers_full. Check against your curriculum.
LESSON_STYLES = ("practical", "discussion", "lecture", "project")
LESSON_CREATOR_STYLES = ("project",)
LESSON_STARTER_MAX = 5
LESSON_MAX = 10
#: Quest Maker (build 23): galaxy style + >3 quests need
#: makers_full. Fictional quests for stories and games only.
QUEST_STYLES = ("adventure", "mystery", "rescue", "galaxy")
QUEST_CREATOR_STYLES = ("galaxy",)
QUEST_STARTER_MAX = 3
QUEST_MAX = 5
#: Press Release (build 24): galaxy tone + >3 paragraphs need
#: makers_full. Draft only — nothing is sent or published.
PRESS_TONES = ("formal", "friendly", "galaxy")
PRESS_CREATOR_TONES = ("galaxy",)
PRESS_STARTER_MAX = 3
PRESS_MAX = 5
#: Debate Prep (build 24): galaxy style + >5 points need
#: makers_full. Practice aid — check every fact yourself.
DEBATE_STYLES = ("balanced", "persuasive", "galaxy")
DEBATE_CREATOR_STYLES = ("galaxy",)
DEBATE_STARTER_MAX = 5
DEBATE_MAX = 10
#: Wedding Vows (build 24): galaxy style + >3 options need
#: makers_full. Drafts only, from details given.
VOWS_STYLES = ("romantic", "funny", "galaxy")
VOWS_CREATOR_STYLES = ("galaxy",)
VOWS_STARTER_MAX = 3
VOWS_MAX = 5
#: Garden Plan (build 24): galaxy style + >5 plants need
#: makers_full. Check local climate/season; nothing ordered.
GARDEN_STYLES = ("vegetables", "herbs", "galaxy")
GARDEN_CREATOR_STYLES = ("galaxy",)
GARDEN_STARTER_MAX = 5
GARDEN_MAX = 10
#: Comic Script (build 24): galaxy style + >5 panels need
#: makers_full. Fictional script draft only.
COMIC_SCRIPT_STYLES = ("adventure", "funny", "galaxy")
COMIC_SCRIPT_CREATOR_STYLES = ("galaxy",)
COMIC_SCRIPT_STARTER_MAX = 5
COMIC_SCRIPT_MAX = 10
#: Vocabulary Builder (build 24): galaxy style + >5 words
#: need makers_full. Study aid — check a dictionary.
VOCAB_STYLES = ("everyday", "academic", "galaxy")
VOCAB_CREATOR_STYLES = ("galaxy",)
VOCAB_STARTER_MAX = 5
VOCAB_MAX = 10
#: Grant Proposal (build 25): galaxy style + >3 sections need
#: makers_full. Draft only — nothing is submitted.
GRANT_STYLES = ("community", "business", "galaxy")
GRANT_CREATOR_STYLES = ("galaxy",)
GRANT_STARTER_MAX = 3
GRANT_MAX = 5
#: Book Club (build 25): galaxy style + >5 questions need
#: makers_full. Discussion draft — expect spoilers.
BOOK_CLUB_STYLES = ("discussion", "fun", "galaxy")
BOOK_CLUB_CREATOR_STYLES = ("galaxy",)
BOOK_CLUB_STARTER_MAX = 5
BOOK_CLUB_MAX = 10
#: Pet Care Plan (build 25): galaxy style + >5 tasks need
#: makers_full. General care ideas — not vet advice.
PET_CARE_STYLES = ("daily", "weekly", "galaxy")
PET_CARE_CREATOR_STYLES = ("galaxy",)
PET_CARE_STARTER_MAX = 5
PET_CARE_MAX = 10
#: Puzzle Maker (build 25): galaxy style + >5 puzzles need
#: makers_full. Answers included — check every one.
PUZZLE_STYLES = ("word", "logic", "galaxy")
PUZZLE_CREATOR_STYLES = ("galaxy",)
PUZZLE_STARTER_MAX = 5
PUZZLE_MAX = 10
#: Tongue Twister (build 25): galaxy style + >5 twisters need
#: makers_full. Clean practice lines only.
TONGUE_STYLES = ("silly", "kids", "galaxy")
TONGUE_CREATOR_STYLES = ("galaxy",)
TONGUE_STARTER_MAX = 5
TONGUE_MAX = 10
#: Time Capsule (build 25): galaxy style + >5 items need
#: makers_full. Draft list — nothing stored or sealed.
CAPSULE_STYLES = ("heartfelt", "funny", "galaxy")
CAPSULE_CREATOR_STYLES = ("galaxy",)
CAPSULE_STARTER_MAX = 5
CAPSULE_MAX = 10
#:Bucket List (build 26): galaxy style + >5 ideas need
#: makers_full. Draft only — nothing is booked.
BUCKET_STYLES = ("adventure", "cozy", "galaxy")
BUCKET_CREATOR_STYLES = ("galaxy",)
BUCKET_STARTER_MAX = 5
BUCKET_MAX = 10
#:Guided Meditation (build 26): galaxy style + >5 steps
#: need makers_full. Relaxation only — not medical care.
MEDITATION_STYLES = ("calm", "sleep", "galaxy")
MEDITATION_CREATOR_STYLES = ("galaxy",)
MEDITATION_STARTER_MAX = 5
MEDITATION_MAX = 10
#:Magic Trick (build 26): galaxy style + >5 tricks need
#: makers_full. Safe props only, practice first.
TRICK_STYLES = ("closeup", "stage", "galaxy")
TRICK_CREATOR_STYLES = ("galaxy",)
TRICK_STARTER_MAX = 5
TRICK_MAX = 10
#:Board Game (build 26): galaxy style + >5 elements need
#: makers_full. Draft rules — playtest for balance.
BOARD_STYLES = ("family", "strategy", "galaxy")
BOARD_CREATOR_STYLES = ("galaxy",)
BOARD_STARTER_MAX = 5
BOARD_MAX = 10
#:Hashtag (build 26): galaxy style + >5 hashtags need
#: makers_full. Draft only — nothing is posted.
HASHTAG_STYLES = ("fun", "professional", "galaxy")
HASHTAG_CREATOR_STYLES = ("galaxy",)
HASHTAG_STARTER_MAX = 5
HASHTAG_MAX = 10
#:Fundraiser (build 26): galaxy style + >5 steps need
#: makers_full. Draft only — no money is collected.
FUNDRAISER_STYLES = ("community", "school", "galaxy")
FUNDRAISER_CREATOR_STYLES = ("galaxy",)
FUNDRAISER_STARTER_MAX = 5
FUNDRAISER_MAX = 10
#:Business Plan Maker (build 27): galaxy style + >5 sections need
#: makers_full.
BUSINESS_PLAN_STYLES = ("lean", "detailed", "galaxy")
BUSINESS_PLAN_CREATOR_STYLES = ("galaxy",)
BUSINESS_PLAN_STARTER_MAX = 5
BUSINESS_PLAN_MAX = 10
#:Coding Challenge Maker (build 27): galaxy style + >5 challenges need
#: makers_full.
CODING_CHALLENGE_STYLES = ("puzzle", "project", "galaxy")
CODING_CHALLENGE_CREATOR_STYLES = ("galaxy",)
CODING_CHALLENGE_STARTER_MAX = 5
CODING_CHALLENGE_MAX = 10
#:Phrasebook Maker (build 27): galaxy style + >5 phrases need
#: makers_full.
PHRASEBOOK_STYLES = ("friendly", "formal", "galaxy")
PHRASEBOOK_CREATOR_STYLES = ("galaxy",)
PHRASEBOOK_STARTER_MAX = 5
PHRASEBOOK_MAX = 10
#:Science Experiment Maker (build 27): galaxy style + >5 experiments need
#: makers_full.
SCIENCE_EXPERIMENT_STYLES = ("kitchen", "classroom", "galaxy")
SCIENCE_EXPERIMENT_CREATOR_STYLES = ("galaxy",)
SCIENCE_EXPERIMENT_STARTER_MAX = 5
SCIENCE_EXPERIMENT_MAX = 10
#:Art Challenge Maker (build 27): galaxy style + >5 challenges need
#: makers_full.
ART_CHALLENGE_STYLES = ("daily", "weekly", "galaxy")
ART_CHALLENGE_CREATOR_STYLES = ("galaxy",)
ART_CHALLENGE_STARTER_MAX = 5
ART_CHALLENGE_MAX = 10
#:Dance Routine Maker (build 27): galaxy style + >5 steps need
#: makers_full.
DANCE_ROUTINE_STYLES = ("fun", "fitness", "galaxy")
DANCE_ROUTINE_CREATOR_STYLES = ("galaxy",)
DANCE_ROUTINE_STARTER_MAX = 5
DANCE_ROUTINE_MAX = 10
#:Craft Project Maker (build 28): galaxy style + >5 projects need
#: makers_full.
CRAFT_PROJECT_STYLES = ("easy", "cozy", "galaxy")
CRAFT_PROJECT_CREATOR_STYLES = ("galaxy",)
CRAFT_PROJECT_STARTER_MAX = 5
CRAFT_PROJECT_MAX = 10
#:Superhero Maker (build 28): galaxy style + >5 powers need
#: makers_full. Original fictional hero only.
SUPERHERO_STYLES = ("classic", "funny", "galaxy")
SUPERHERO_CREATOR_STYLES = ("galaxy",)
SUPERHERO_STARTER_MAX = 5
SUPERHERO_MAX = 10
#:Mocktail Maker (build 28): galaxy style + >5 recipes need
#: makers_full. Alcohol-free only.
MOCKTAIL_STYLES = ("fruity", "fizzy", "galaxy")
MOCKTAIL_CREATOR_STYLES = ("galaxy",)
MOCKTAIL_STARTER_MAX = 5
MOCKTAIL_MAX = 10
#:Fortune Cookie Maker (build 28): galaxy style + >5 fortunes
#: need makers_full. For fun — not predictions.
FORTUNE_COOKIE_STYLES = ("lucky", "funny", "galaxy")
FORTUNE_COOKIE_CREATOR_STYLES = ("galaxy",)
FORTUNE_COOKIE_STARTER_MAX = 5
FORTUNE_COOKIE_MAX = 10
#:Camping Guide Maker (build 28): galaxy style + >5 tips need
#: makers_full.
CAMPING_GUIDE_STYLES = ("family", "backyard", "galaxy")
CAMPING_GUIDE_CREATOR_STYLES = ("galaxy",)
CAMPING_GUIDE_STARTER_MAX = 5
CAMPING_GUIDE_MAX = 10
#:Compliment Maker (build 28): galaxy style + >5 compliments
#: need makers_full.
COMPLIMENT_STYLES = ("heartfelt", "funny", "galaxy")
COMPLIMENT_CREATOR_STYLES = ("galaxy",)
COMPLIMENT_STARTER_MAX = 5
COMPLIMENT_MAX = 10
#:AI Picnic Plan Maker (build 29): galaxy style + >5 items need
#: makers_full.
PICNIC_PLAN_STYLES = ("classic", "family", "galaxy")
PICNIC_PLAN_CREATOR_STYLES = ("galaxy",)
PICNIC_PLAN_STARTER_MAX = 5
PICNIC_PLAN_MAX = 10
#:AI Stargazing Maker (build 29): galaxy style + >5 items need
#: makers_full.
STARGAZING_STYLES = ("beginner", "family", "galaxy")
STARGAZING_CREATOR_STYLES = ("galaxy",)
STARGAZING_STARTER_MAX = 5
STARGAZING_MAX = 10
#:AI Photo Challenge Maker (build 29): galaxy style + >5 items need
#: makers_full.
PHOTO_CHALLENGE_STYLES = ("fun", "creative", "galaxy")
PHOTO_CHALLENGE_CREATOR_STYLES = ("galaxy",)
PHOTO_CHALLENGE_STARTER_MAX = 5
PHOTO_CHALLENGE_MAX = 10
#:AI Kindness Challenge Maker (build 29): galaxy style + >5 items need
#: makers_full.
KINDNESS_CHALLENGE_STYLES = ("gentle", "fun", "galaxy")
KINDNESS_CHALLENGE_CREATOR_STYLES = ("galaxy",)
KINDNESS_CHALLENGE_STARTER_MAX = 5
KINDNESS_CHALLENGE_MAX = 10
#:AI Karaoke Night Maker (build 29): galaxy style + >5 items need
#: makers_full.
KARAOKE_NIGHT_STYLES = ("family", "party", "galaxy")
KARAOKE_NIGHT_CREATOR_STYLES = ("galaxy",)
KARAOKE_NIGHT_STARTER_MAX = 5
KARAOKE_NIGHT_MAX = 10
#:AI Puppet Show Maker (build 29): galaxy style + >5 items need
#: makers_full.
PUPPET_SHOW_STYLES = ("funny", "cozy", "galaxy")
PUPPET_SHOW_CREATOR_STYLES = ("galaxy",)
PUPPET_SHOW_STARTER_MAX = 5
PUPPET_SHOW_MAX = 10
#:AI Party Plan Maker (build 30): galaxy style + >5 items need
#: makers_full.
PARTY_PLAN_STYLES = ("fun", "family", "galaxy")
PARTY_PLAN_CREATOR_STYLES = ("galaxy",)
PARTY_PLAN_STARTER_MAX = 5
PARTY_PLAN_MAX = 10
#:AI Campfire Story Maker (build 30): galaxy style + >5 items need
#: makers_full.
CAMPFIRE_STORY_STYLES = ("cozy", "spooky", "galaxy")
CAMPFIRE_STORY_CREATOR_STYLES = ("galaxy",)
CAMPFIRE_STORY_STARTER_MAX = 5
CAMPFIRE_STORY_MAX = 10
#:AI Treasure Map Maker (build 30): galaxy style + >5 items need
#: makers_full.
TREASURE_MAP_STYLES = ("backyard", "pirate", "galaxy")
TREASURE_MAP_CREATOR_STYLES = ("galaxy",)
TREASURE_MAP_STARTER_MAX = 5
TREASURE_MAP_MAX = 10
#:AI Robot Design Maker (build 30): galaxy style + >5 items need
#: makers_full.
ROBOT_DESIGN_STYLES = ("friendly", "hero", "galaxy")
ROBOT_DESIGN_CREATOR_STYLES = ("galaxy",)
ROBOT_DESIGN_STARTER_MAX = 5
ROBOT_DESIGN_MAX = 10
#:AI Game Night Maker (build 30): galaxy style + >5 items need
#: makers_full.
GAME_NIGHT_STYLES = ("family", "party", "galaxy")
GAME_NIGHT_CREATOR_STYLES = ("galaxy",)
GAME_NIGHT_STARTER_MAX = 5
GAME_NIGHT_MAX = 10
#:AI Lullaby Maker (build 30): galaxy style + >5 items need
#: makers_full.
LULLABY_STYLES = ("gentle", "dreamy", "galaxy")
LULLABY_CREATOR_STYLES = ("galaxy",)
LULLABY_STARTER_MAX = 5
LULLABY_MAX = 10
#:AI Talent Show Maker (build 31): galaxy style + >5 items need
#: makers_full.
TALENT_SHOW_STYLES = ("fun", "family", "galaxy")
TALENT_SHOW_CREATOR_STYLES = ("galaxy",)
TALENT_SHOW_STARTER_MAX = 5
TALENT_SHOW_MAX = 10
#:AI Sleepover Plan Maker (build 31): galaxy style + >5 items need
#: makers_full.
SLEEPOVER_PLAN_STYLES = ("cozy", "fun", "galaxy")
SLEEPOVER_PLAN_CREATOR_STYLES = ("galaxy",)
SLEEPOVER_PLAN_STARTER_MAX = 5
SLEEPOVER_PLAN_MAX = 10
#:AI Snow Day Plan Maker (build 31): galaxy style + >5 items need
#: makers_full.
SNOW_DAY_PLAN_STYLES = ("cozy", "outdoor", "galaxy")
SNOW_DAY_PLAN_CREATOR_STYLES = ("galaxy",)
SNOW_DAY_PLAN_STARTER_MAX = 5
SNOW_DAY_PLAN_MAX = 10
#:AI Treehouse Design Maker (build 31): galaxy style + >5 items need
#: makers_full.
TREEHOUSE_DESIGN_STYLES = ("cozy", "adventure", "galaxy")
TREEHOUSE_DESIGN_CREATOR_STYLES = ("galaxy",)
TREEHOUSE_DESIGN_STARTER_MAX = 5
TREEHOUSE_DESIGN_MAX = 10
#:AI Secret Handshake Maker (build 31): galaxy style + >5 items need
#: makers_full.
SECRET_HANDSHAKE_STYLES = ("silly", "cool", "galaxy")
SECRET_HANDSHAKE_CREATOR_STYLES = ("galaxy",)
SECRET_HANDSHAKE_STARTER_MAX = 5
SECRET_HANDSHAKE_MAX = 10
#:AI Parade Plan Maker (build 31): galaxy style + >5 items need
#: makers_full.
PARADE_PLAN_STYLES = ("festive", "family", "galaxy")
PARADE_PLAN_CREATOR_STYLES = ("galaxy",)
PARADE_PLAN_STARTER_MAX = 5
PARADE_PLAN_MAX = 10
#:AI Beach Day Plan Maker (build 32): galaxy style + >5 items need
#: makers_full.
BEACH_DAY_PLAN_STYLES = ("sunny", "family", "galaxy")
BEACH_DAY_PLAN_CREATOR_STYLES = ("galaxy",)
BEACH_DAY_PLAN_STARTER_MAX = 5
BEACH_DAY_PLAN_MAX = 10
#:AI Blanket Fort Maker (build 32): galaxy style + >5 items need
#: makers_full.
BLANKET_FORT_STYLES = ("cozy", "adventure", "galaxy")
BLANKET_FORT_CREATOR_STYLES = ("galaxy",)
BLANKET_FORT_STARTER_MAX = 5
BLANKET_FORT_MAX = 10
#:AI Lemonade Stand Maker (build 32): galaxy style + >5 items need
#: makers_full.
LEMONADE_STAND_STYLES = ("cheerful", "family", "galaxy")
LEMONADE_STAND_CREATOR_STYLES = ("galaxy",)
LEMONADE_STAND_STARTER_MAX = 5
LEMONADE_STAND_MAX = 10
#:AI Kite Design Maker (build 32): galaxy style + >5 items need
#: makers_full.
KITE_DESIGN_STYLES = ("colorful", "adventure", "galaxy")
KITE_DESIGN_CREATOR_STYLES = ("galaxy",)
KITE_DESIGN_STARTER_MAX = 5
KITE_DESIGN_MAX = 10
#:AI Rain Day Plan Maker (build 32): galaxy style + >5 items need
#: makers_full.
RAIN_DAY_PLAN_STYLES = ("cozy", "fun", "galaxy")
RAIN_DAY_PLAN_CREATOR_STYLES = ("galaxy",)
RAIN_DAY_PLAN_STARTER_MAX = 5
RAIN_DAY_PLAN_MAX = 10
#:AI Club Rules Maker (build 32): galaxy style + >5 items need
#: makers_full.
CLUB_RULES_STYLES = ("kind", "fun", "galaxy")
CLUB_RULES_CREATOR_STYLES = ("galaxy",)
CLUB_RULES_STARTER_MAX = 5
CLUB_RULES_MAX = 10
#:AI Snow Globe Maker (build 33): galaxy style + >5 items need
#: makers_full.
SNOW_GLOBE_STYLES = ("cozy", "sparkly", "galaxy")
SNOW_GLOBE_CREATOR_STYLES = ("galaxy",)
SNOW_GLOBE_STARTER_MAX = 5
SNOW_GLOBE_MAX = 10
#:AI Paper Airplane Maker (build 33): galaxy style + >5 items need
#: makers_full.
PAPER_AIRPLANE_STYLES = ("speedy", "tricky", "galaxy")
PAPER_AIRPLANE_CREATOR_STYLES = ("galaxy",)
PAPER_AIRPLANE_STARTER_MAX = 5
PAPER_AIRPLANE_MAX = 10
#:AI Fortune Teller Maker (build 33): galaxy style + >5 items need
#: makers_full.
FORTUNE_TELLER_STYLES = ("silly", "kind", "galaxy")
FORTUNE_TELLER_CREATOR_STYLES = ("galaxy",)
FORTUNE_TELLER_STARTER_MAX = 5
FORTUNE_TELLER_MAX = 10
#:AI Magic Potion Maker (build 33): galaxy style + >5 items need
#: makers_full.
MAGIC_POTION_STYLES = ("bubbly", "sparkly", "galaxy")
MAGIC_POTION_CREATOR_STYLES = ("galaxy",)
MAGIC_POTION_STARTER_MAX = 5
MAGIC_POTION_MAX = 10
#:AI Dragon Egg Maker (build 33): galaxy style + >5 items need
#: makers_full.
DRAGON_EGG_STYLES = ("scaly", "shiny", "galaxy")
DRAGON_EGG_CREATOR_STYLES = ("galaxy",)
DRAGON_EGG_STARTER_MAX = 5
DRAGON_EGG_MAX = 10
#:AI Secret Code Maker (build 33): galaxy style + >5 items need
#: makers_full.
SECRET_CODE_STYLES = ("silly", "clever", "galaxy")
SECRET_CODE_CREATOR_STYLES = ("galaxy",)
SECRET_CODE_STARTER_MAX = 5
SECRET_CODE_MAX = 10
#: Text creations that download as a .txt file (builds 12-16).
TEXT_DOWNLOAD_KINDS = (
    "dream_journal", "presentation", "social_calendar",
    "meal_planner", "travel_plan", "gift_ideas", "bedtime_story",
    "affirmation", "joke", "cosmic_reading",
    "quiz_trivia", "riddle", "speech_writer", "product_description",
    "cover_letter", "email_writer", "story_blurb", "workout_playlist",
    "thank_you_note", "invitation", "social_bio", "username_gen",
    "chapter_outline", "dialogue_scene",
    "apology_letter", "congrats_message", "welcome_message",
    "event_description", "character_backstory", "world_lore",
    "farewell_message", "get_well_message", "holiday_greeting",
    "review_helper", "faq_generator", "mission_statement",
    "slogan_tagline", "birthday_message", "study_flashcards",
    "packing_list", "habit_plan", "newsletter_draft",
    "interview_prep", "pros_cons", "movie_picker",
    "meeting_agenda", "elevator_pitch", "icebreaker",
    "book_picker", "study_plan", "date_ideas",
    "scavenger_hunt", "magic_spell", "ad_copy",
    "magic_item", "video_script", "podcast_outline",
    "journal_prompts", "lesson_plan", "quest_maker",
    "press_release", "debate_prep", "wedding_vows",
    "garden_plan", "comic_script", "vocabulary_builder",
    "grant_proposal", "book_club", "pet_care_plan",
    "puzzle_maker", "tongue_twister", "time_capsule",
    "bucket_list", "meditation", "magic_trick",
    "board_game", "hashtag_gen", "fundraiser",
    "business_plan", "coding_challenge", "phrasebook",
    "science_experiment", "art_challenge", "dance_routine",
    "craft_project", "superhero", "mocktail",
    "fortune_cookie", "camping_guide", "compliment",
    "picnic_plan", "stargazing", "photo_challenge",
    "kindness_challenge", "karaoke_night", "puppet_show",
    "party_plan", "campfire_story", "treasure_map",
    "robot_design", "game_night", "lullaby",
    "talent_show", "sleepover_plan", "snow_day_plan",
    "treehouse_design", "secret_handshake", "parade_plan",
    "beach_day_plan", "blanket_fort", "lemonade_stand",
    "kite_design", "rain_day_plan", "club_rules",
    "snow_globe", "paper_airplane", "fortune_teller",
    "magic_potion", "dragon_egg", "secret_code",
)

AUDIO_PROVIDER_NOTE = (
    "Real AI voice audio (ElevenLabs premade voice, free plan). "
    "Download the MP3 to keep — ringtone, notification sound, or character lines."
)
AUDIO_LICENSE = "Generated with a real AI voice through Magic of AI (ElevenLabs free plan, premade voice)."


# ------------------------------------------------------------------ helpers
def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _day_start() -> dt.datetime:
    return _utcnow().replace(hour=0, minute=0, second=0, microsecond=0)


def generations_today(db: Session, user: m.User, media: str) -> int:
    # Ringtone (audio) generations share the text/voice daily pool —
    # both are model/voice calls, capped together honestly.
    kinds = (
        m.MAKER_IMAGE_KINDS if media == "image"
        else m.MAKER_TEXT_KINDS + m.MAKER_AUDIO_KINDS
    )
    count = (
        db.query(m.AiCreation)
        .filter(
            m.AiCreation.user_id == user.id,
            m.AiCreation.kind.in_(kinds),
            m.AiCreation.created_at >= _day_start(),
        )
        .count()
    )
    if media == "image":
        # Brand kits built from an own logo (build 11) make no
        # provider call, so they must not eat the image cap; only
        # fresh-art brand kits count (they are in the pool above).
        derived = (
            db.query(m.AiCreation)
            .filter(
                m.AiCreation.user_id == user.id,
                m.AiCreation.kind == "brand_kit",
                m.AiCreation.created_at >= _day_start(),
            )
            .all()
        )
        count -= sum(
            1 for row in derived
            if ((row.meta or {}).get("brand") or {}).get("source_creation_id")
        )
    return count


def generation_cap(db: Session, user: m.User, media: str) -> int | None:
    key = "maker_image_generations_per_day" if media == "image" else "maker_text_generations_per_day"
    return plans.limits_for_tier(plans.get_user_tier(db, user)).get(key)


def require_budget(db: Session, user: m.User, media: str) -> None:
    # Daily cap is checked BEFORE charging: a cap rejection must
    # never cost credits. (Previously spend ran first, so hitting
    # the cap still charged.) Credits: image 5, text 1; owner
    # unlimited (spend is a no-op for the owner).
    cap = generation_cap(db, user, media)
    used = generations_today(db, user, media) if cap is not None else 0
    if cap is not None and used >= cap:
        tier = plans.get_user_tier(db, user)
        upgrade = " Creator ($10/mo) raises the daily limit." if tier == "starter" else ""
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=(
                f"Daily AI {media} generation limit reached ({used}/{cap} today). "
                f"It resets at midnight UTC.{upgrade}"
            ),
        )
    from core import credits as _credits
    # No-refunds policy: pre-check only here; the final charge is
    # written when the creation row saves (success). Failures are
    # never charged, and no credit-back/refund path exists.
    _credits.defer_charge(db, user, "maker_image" if media == "image" else "maker_text")


def maker_or_422(kind: str) -> dict:
    maker = MAKERS.get(kind)
    if maker is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"kind must be one of {sorted(MAKERS)}",
        )
    return maker


def resolve_style(db: Session, user: m.User, kind: str, style: str | None) -> str:
    """Validate the style for this maker + tier (Creator styles 403)."""
    maker = maker_or_422(kind)
    styles = maker.get("styles") or {}
    style_key = (style or maker.get("default_style") or "").strip().lower()
    if style_key not in styles:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"style must be one of {sorted(styles)} for the {maker['label']}",
        )
    if styles[style_key]["creator_only"]:
        plans.require_feature(db, user, "makers_full")
    return style_key


def own_creation(db: Session, user: m.User, creation_id: str) -> m.AiCreation:
    """Fetch one of the user's own creations; 404 for anyone else's."""
    try:
        cid = uuid.UUID(str(creation_id))
    except (ValueError, TypeError):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Creation not found")
    row = (
        db.query(m.AiCreation)
        .filter(m.AiCreation.id == cid, m.AiCreation.user_id == user.id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Creation not found")
    return row


def creation_out(row: m.AiCreation) -> dict:
    return {
        "id": str(row.id),
        "kind": row.kind,
        "title": row.title,
        "prompt": row.prompt,
        "style": row.style,
        "aspect": row.aspect,
        "width": row.width,
        "height": row.height,
        "provider": row.provider,
        # Honest per-provider label (Round 2: FLUX primary).
        "provider_note": (
            CLOUDFLARE_PROVIDER_NOTE if row.provider == "cloudflare_workers_ai"
            else FALLBACK_PROVIDER_NOTE if row.provider == "ai_horde"
            else IMAGE_PROVIDER_NOTE if row.kind in m.MAKER_IMAGE_KINDS
            else AUDIO_PROVIDER_NOTE if row.kind in m.MAKER_AUDIO_KINDS
            else None
        ),
        "license": row.license,
        "content_type": row.content_type,
        "bytes": len(row.image_bytes or b""),
        "text_content": row.text_content,
        "meta": row.meta or {},
        "image_path": (
            f"v1/makers/creations/{row.id}/image"
            if row.image_bytes and row.kind in m.MAKER_IMAGE_KINDS else None
        ),
        "audio_path": (
            f"v1/makers/creations/{row.id}/audio"
            if row.image_bytes and row.kind in m.MAKER_AUDIO_KINDS else None
        ),
        "download_path": (
            f"v1/makers/creations/{row.id}/download"
            if row.image_bytes or (row.text_content and row.kind in TEXT_DOWNLOAD_KINDS)
            else None
        ),
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


def usage_state(db: Session, user: m.User) -> dict:
    return {
        "tier": plans.get_user_tier(db, user),
        "image_used_today": generations_today(db, user, "image"),
        "image_limit": generation_cap(db, user, "image"),
        "text_used_today": generations_today(db, user, "text"),
        "text_limit": generation_cap(db, user, "text"),
    }


# Per-tier catalog cache (Round 2, Dec 19, 2026): the catalog is
# static per tier except the daily-idea theme (weekday) and the
# caller's usage counts. Before, has_feature() ran a subscription
# DB query per maker + per style (~7.2s live). Now: one tier lookup,
# feature set computed once, static payload cached per (tier, weekday);
# usage stays fresh per user.
_CATALOG_CACHE: dict[tuple[str, int], dict] = {}


def catalog(db: Session, user: m.User) -> dict:
    """Maker catalog for the UI: kinds, styles, tier locks, usage."""
    tier = plans.get_user_tier(db, user)
    key = (tier, _utcnow().weekday())
    static = _CATALOG_CACHE.get(key)
    if static is None:
        static = _catalog_static(tier)
        _CATALOG_CACHE[key] = static
    return {**static, "usage": usage_state(db, user), "tier": tier,
            "maker_count": len(static["makers"]), "cached": True}


def _catalog_static(tier: str) -> dict:
    allowed = plans.features_for_tier(tier)
    is_owner_tier = tier == "owner"
    makers_full = is_owner_tier or "makers_full" in allowed
    makers = []
    for kind, maker in MAKERS.items():
        styles = [
            {
                "id": sid,
                "label": s["label"],
                "creator_only": s["creator_only"],
                "locked": s["creator_only"] and not makers_full,
            }
            for sid, s in (maker.get("styles") or {}).items()
        ]
        makers.append({
            "kind": kind,
            "label": maker["label"],
            "blurb": maker["blurb"],
            "media": maker["media"],
            "feature": maker["feature"],
            "unlocked": is_owner_tier or maker["feature"] in allowed,
            "default_style": maker.get("default_style"),
            "styles": styles,
        })
    return {
        "makers": makers,
        "caption_platforms": list(CAPTION_PLATFORMS),
        "caption_tones": list(CAPTION_TONES),
        "story_genres": list(STORY_GENRES),
        "name_categories": list(NAME_CATEGORIES),
        "prompt_targets": list(PROMPT_TARGETS),
        "poem_forms": list(POEM_FORMS),
        "poem_creator_forms": list(POEM_CREATOR_FORMS),
        "poem_moods": list(POEM_MOODS),
        "recipe_cuisines": list(RECIPE_CUISINES),
        "recipe_diets": list(RECIPE_DIETS),
        "recipe_creator_diets": list(RECIPE_CREATOR_DIETS),
        "workout_goals": list(WORKOUT_GOALS),
        "workout_levels": list(WORKOUT_LEVELS),
        "workout_creator_levels": list(WORKOUT_CREATOR_LEVELS),
        "workout_equipment": list(WORKOUT_EQUIPMENT),
        "resume_styles": list(RESUME_STYLES),
        "resume_creator_styles": list(RESUME_CREATOR_STYLES),
        "translate_languages": [
            {"code": code, "label": label}
            for code, label in TRANSLATE_LANGUAGES.items()
        ],
        "translate_tones": list(TRANSLATE_TONES),
        "translate_creator_tones": list(TRANSLATE_CREATOR_TONES),
        "daily_idea_theme_today": DAILY_IDEA_THEMES[_utcnow().weekday()],
        "dream_lenses": list(DREAM_LENSES),
        "dream_creator_lenses": list(DREAM_CREATOR_LENSES),
        "dream_moods": list(DREAM_MOODS),
        "presentation_audiences": list(PRESENTATION_AUDIENCES),
        "presentation_creator_audiences": list(PRESENTATION_CREATOR_AUDIENCES),
        "presentation_starter_max_slides": PRESENTATION_STARTER_MAX_SLIDES,
        "presentation_max_slides": PRESENTATION_MAX_SLIDES,
        "social_platforms": list(SOCIAL_PLATFORMS),
        "social_goals": list(SOCIAL_GOALS),
        "social_starter_max_days": SOCIAL_STARTER_MAX_DAYS,
        "social_max_days": SOCIAL_MAX_DAYS,
        "meal_starter_max_days": MEAL_STARTER_MAX_DAYS,
        "meal_max_days": MEAL_MAX_DAYS,
        "travel_paces": list(TRAVEL_PACES),
        "travel_creator_paces": list(TRAVEL_CREATOR_PACES),
        "travel_starter_max_days": TRAVEL_STARTER_MAX_DAYS,
        "travel_max_days": TRAVEL_MAX_DAYS,
        "gift_occasions": list(GIFT_OCCASIONS),
        "gift_budgets": list(GIFT_BUDGETS),
        "gift_creator_budgets": list(GIFT_CREATOR_BUDGETS),
        "bedtime_age_groups": list(BEDTIME_AGE_GROUPS),
        "bedtime_moods": list(BEDTIME_MOODS),
        "bedtime_lengths": list(BEDTIME_LENGTHS),
        "bedtime_creator_lengths": list(BEDTIME_CREATOR_LENGTHS),
        "affirmation_themes": list(AFFIRMATION_THEMES),
        "affirmation_starter_max": AFFIRMATION_STARTER_MAX,
        "affirmation_max": AFFIRMATION_MAX,
        "joke_styles": list(JOKE_STYLES),
        "joke_creator_styles": list(JOKE_CREATOR_STYLES),
        "joke_starter_max": JOKE_STARTER_MAX,
        "joke_max": JOKE_MAX,
        "cosmic_signs": list(COSMIC_SIGNS),
        "cosmic_focuses": list(COSMIC_FOCUSES),
        "cosmic_timeframes": list(COSMIC_TIMEFRAMES),
        "cosmic_creator_timeframes": list(COSMIC_CREATOR_TIMEFRAMES),
        "quiz_difficulties": list(QUIZ_DIFFICULTIES),
        "quiz_creator_difficulties": list(QUIZ_CREATOR_DIFFICULTIES),
        "quiz_formats": list(QUIZ_FORMATS),
        "quiz_creator_formats": list(QUIZ_CREATOR_FORMATS),
        "quiz_starter_max": QUIZ_STARTER_MAX,
        "quiz_max": QUIZ_MAX,
        "riddle_styles": list(RIDDLE_STYLES),
        "riddle_creator_styles": list(RIDDLE_CREATOR_STYLES),
        "riddle_starter_max": RIDDLE_STARTER_MAX,
        "riddle_max": RIDDLE_MAX,
        "speech_occasions": list(SPEECH_OCCASIONS),
        "speech_creator_occasions": list(SPEECH_CREATOR_OCCASIONS),
        "speech_tones": list(SPEECH_TONES),
        "speech_lengths": list(SPEECH_LENGTHS),
        "speech_creator_lengths": list(SPEECH_CREATOR_LENGTHS),
        "product_platforms": list(PRODUCT_PLATFORMS),
        "product_creator_platforms": list(PRODUCT_CREATOR_PLATFORMS),
        "product_tones": list(PRODUCT_TONES),
        "voice_line_moods": list(VOICE_LINE_MOODS),
        "voice_line_creator_moods": list(VOICE_LINE_CREATOR_MOODS),
        "voice_line_starter_max": VOICE_LINE_STARTER_MAX,
        "voice_line_max": VOICE_LINE_MAX,
        "cover_letter_tones": list(COVER_LETTER_TONES),
        "cover_letter_creator_tones": list(COVER_LETTER_CREATOR_TONES),
        "cover_letter_lengths": list(COVER_LETTER_LENGTHS),
        "cover_letter_creator_lengths": list(COVER_LETTER_CREATOR_LENGTHS),
        "email_tones": list(EMAIL_TONES),
        "email_creator_tones": list(EMAIL_CREATOR_TONES),
        "email_lengths": list(EMAIL_LENGTHS),
        "email_creator_lengths": list(EMAIL_CREATOR_LENGTHS),
        "blurb_styles": list(BLURB_STYLES),
        "blurb_creator_styles": list(BLURB_CREATOR_STYLES),
        "blurb_starter_max": BLURB_STARTER_MAX,
        "blurb_max": BLURB_MAX,
        "playlist_genres": list(PLAYLIST_GENRES),
        "playlist_creator_genres": list(PLAYLIST_CREATOR_GENRES),
        "playlist_energies": list(PLAYLIST_ENERGIES),
        "playlist_creator_energies": list(PLAYLIST_CREATOR_ENERGIES),
        "playlist_starter_max": PLAYLIST_STARTER_MAX,
        "playlist_max": PLAYLIST_MAX,
        "card_rarities": list(CARD_RARITIES),
        "card_creator_rarities": list(CARD_CREATOR_RARITIES),
        "thank_you_tones": list(THANK_YOU_TONES),
        "thank_you_creator_tones": list(THANK_YOU_CREATOR_TONES),
        "thank_you_lengths": list(THANK_YOU_LENGTHS),
        "thank_you_creator_lengths": list(THANK_YOU_CREATOR_LENGTHS),
        "invite_occasions": list(INVITE_OCCASIONS),
        "invite_styles": list(INVITE_STYLES),
        "invite_creator_styles": list(INVITE_CREATOR_STYLES),
        "invite_starter_max": INVITE_STARTER_MAX,
        "invite_max": INVITE_MAX,
        "bio_platforms": list(BIO_PLATFORMS),
        "bio_creator_platforms": list(BIO_CREATOR_PLATFORMS),
        "bio_tones": list(BIO_TONES),
        "bio_starter_max": BIO_STARTER_MAX,
        "bio_max": BIO_MAX,
        "username_styles": list(USERNAME_STYLES),
        "username_creator_styles": list(USERNAME_CREATOR_STYLES),
        "username_starter_max": USERNAME_STARTER_MAX,
        "username_max": USERNAME_MAX,
        "outline_styles": list(OUTLINE_STYLES),
        "outline_creator_styles": list(OUTLINE_CREATOR_STYLES),
        "outline_starter_max": OUTLINE_STARTER_MAX,
        "outline_max": OUTLINE_MAX,
        "dialogue_moods": list(DIALOGUE_MOODS),
        "dialogue_creator_moods": list(DIALOGUE_CREATOR_MOODS),
        "dialogue_lengths": list(DIALOGUE_LENGTHS),
        "dialogue_creator_lengths": list(DIALOGUE_CREATOR_LENGTHS),
        "apology_tones": list(APOLOGY_TONES),
        "apology_creator_tones": list(APOLOGY_CREATOR_TONES),
        "apology_lengths": list(APOLOGY_LENGTHS),
        "apology_creator_lengths": list(APOLOGY_CREATOR_LENGTHS),
        "congrats_occasions": list(CONGRATS_OCCASIONS),
        "congrats_creator_occasions": list(CONGRATS_CREATOR_OCCASIONS),
        "congrats_tones": list(CONGRATS_TONES),
        "congrats_starter_max": CONGRATS_STARTER_MAX,
        "congrats_max": CONGRATS_MAX,
        "welcome_audiences": list(WELCOME_AUDIENCES),
        "welcome_tones": list(WELCOME_TONES),
        "welcome_creator_tones": list(WELCOME_CREATOR_TONES),
        "welcome_starter_max": WELCOME_STARTER_MAX,
        "welcome_max": WELCOME_MAX,
        "event_styles": list(EVENT_STYLES),
        "event_creator_styles": list(EVENT_CREATOR_STYLES),
        "event_lengths": list(EVENT_LENGTHS),
        "event_creator_lengths": list(EVENT_CREATOR_LENGTHS),
        "backstory_styles": list(BACKSTORY_STYLES),
        "backstory_creator_styles": list(BACKSTORY_CREATOR_STYLES),
        "backstory_lengths": list(BACKSTORY_LENGTHS),
        "backstory_creator_lengths": list(BACKSTORY_CREATOR_LENGTHS),
        "lore_types": list(LORE_TYPES),
        "lore_creator_types": list(LORE_CREATOR_TYPES),
        "lore_styles": list(LORE_STYLES),
        "lore_creator_styles": list(LORE_CREATOR_STYLES),
        "farewell_tones": list(FAREWELL_TONES),
        "farewell_creator_tones": list(FAREWELL_CREATOR_TONES),
        "farewell_lengths": list(FAREWELL_LENGTHS),
        "farewell_creator_lengths": list(FAREWELL_CREATOR_LENGTHS),
        "get_well_tones": list(GET_WELL_TONES),
        "get_well_creator_tones": list(GET_WELL_CREATOR_TONES),
        "get_well_starter_max": GET_WELL_STARTER_MAX,
        "get_well_max": GET_WELL_MAX,
        "holiday_kinds": list(HOLIDAY_KINDS),
        "holiday_creator_kinds": list(HOLIDAY_CREATOR_KINDS),
        "holiday_tones": list(HOLIDAY_TONES),
        "holiday_starter_max": HOLIDAY_STARTER_MAX,
        "holiday_max": HOLIDAY_MAX,
        "new_year_options": ["goodbye_2026", "welcome_2027"],
        "new_year_outputs": ["card", "clip"],
        "review_tones": list(REVIEW_TONES),
        "review_creator_tones": list(REVIEW_CREATOR_TONES),
        "review_lengths": list(REVIEW_LENGTHS),
        "review_creator_lengths": list(REVIEW_CREATOR_LENGTHS),
        "faq_styles": list(FAQ_STYLES),
        "faq_creator_styles": list(FAQ_CREATOR_STYLES),
        "faq_starter_max": FAQ_STARTER_MAX,
        "faq_max": FAQ_MAX,
        "mission_styles": list(MISSION_STYLES),
        "mission_creator_styles": list(MISSION_CREATOR_STYLES),
        "mission_starter_max": MISSION_STARTER_MAX,
        "mission_max": MISSION_MAX,
        "slogan_styles": list(SLOGAN_STYLES),
        "slogan_creator_styles": list(SLOGAN_CREATOR_STYLES),
        "slogan_starter_max": SLOGAN_STARTER_MAX,
        "slogan_max": SLOGAN_MAX,
        "birthday_tones": list(BIRTHDAY_TONES),
        "birthday_creator_tones": list(BIRTHDAY_CREATOR_TONES),
        "birthday_starter_max": BIRTHDAY_STARTER_MAX,
        "birthday_max": BIRTHDAY_MAX,
        "flashcard_levels": list(FLASHCARD_LEVELS),
        "flashcard_creator_levels": list(FLASHCARD_CREATOR_LEVELS),
        "flashcard_starter_max": FLASHCARD_STARTER_MAX,
        "flashcard_max": FLASHCARD_MAX,
        "packing_styles": list(PACKING_STYLES),
        "packing_creator_styles": list(PACKING_CREATOR_STYLES),
        "packing_starter_max_days": PACKING_STARTER_MAX_DAYS,
        "packing_max_days": PACKING_MAX_DAYS,
        "habit_paces": list(HABIT_PACES),
        "habit_creator_paces": list(HABIT_CREATOR_PACES),
        "habit_durations": list(HABIT_DURATIONS),
        "habit_creator_durations": list(HABIT_CREATOR_DURATIONS),
        "newsletter_tones": list(NEWSLETTER_TONES),
        "newsletter_creator_tones": list(NEWSLETTER_CREATOR_TONES),
        "newsletter_lengths": list(NEWSLETTER_LENGTHS),
        "newsletter_creator_lengths": list(NEWSLETTER_CREATOR_LENGTHS),
        "interview_levels": list(INTERVIEW_LEVELS),
        "interview_creator_levels": list(INTERVIEW_CREATOR_LEVELS),
        "interview_starter_max": INTERVIEW_STARTER_MAX,
        "interview_max": INTERVIEW_MAX,
        "pros_cons_styles": list(PROS_CONS_STYLES),
        "pros_cons_creator_styles": list(PROS_CONS_CREATOR_STYLES),
        "pros_cons_starter_max": PROS_CONS_STARTER_MAX,
        "pros_cons_max": PROS_CONS_MAX,
        "movie_vibes": list(MOVIE_VIBES),
        "movie_creator_vibes": list(MOVIE_CREATOR_VIBES),
        "movie_starter_max": MOVIE_STARTER_MAX,
        "movie_max": MOVIE_MAX,
        "agenda_styles": list(AGENDA_STYLES),
        "agenda_creator_styles": list(AGENDA_CREATOR_STYLES),
        "agenda_starter_max": AGENDA_STARTER_MAX,
        "agenda_max": AGENDA_MAX,
        "pitch_styles": list(PITCH_STYLES),
        "pitch_creator_styles": list(PITCH_CREATOR_STYLES),
        "pitch_starter_max": PITCH_STARTER_MAX,
        "pitch_max": PITCH_MAX,
        "icebreaker_tones": list(ICEBREAKER_TONES),
        "icebreaker_creator_tones": list(ICEBREAKER_CREATOR_TONES),
        "icebreaker_starter_max": ICEBREAKER_STARTER_MAX,
        "icebreaker_max": ICEBREAKER_MAX,
        "book_vibes": list(BOOK_VIBES),
        "book_creator_vibes": list(BOOK_CREATOR_VIBES),
        "book_starter_max": BOOK_STARTER_MAX,
        "book_max": BOOK_MAX,
        "study_paces": list(STUDY_PACES),
        "study_creator_paces": list(STUDY_CREATOR_PACES),
        "study_starter_max": STUDY_STARTER_MAX,
        "study_max": STUDY_MAX,
        "date_styles": list(DATE_STYLES),
        "date_creator_styles": list(DATE_CREATOR_STYLES),
        "date_starter_max": DATE_STARTER_MAX,
        "date_max": DATE_MAX,
        "hunt_styles": list(HUNT_STYLES),
        "hunt_creator_styles": list(HUNT_CREATOR_STYLES),
        "hunt_starter_max": HUNT_STARTER_MAX,
        "hunt_max": HUNT_MAX,
        "spell_schools": list(SPELL_SCHOOLS),
        "spell_creator_schools": list(SPELL_CREATOR_SCHOOLS),
        "spell_starter_max": SPELL_STARTER_MAX,
        "spell_max": SPELL_MAX,
        "ad_tones": list(AD_TONES),
        "ad_creator_tones": list(AD_CREATOR_TONES),
        "ad_starter_max": AD_STARTER_MAX,
        "ad_max": AD_MAX,
        "item_rarities": list(ITEM_RARITIES),
        "item_creator_rarities": list(ITEM_CREATOR_RARITIES),
        "item_starter_max": ITEM_STARTER_MAX,
        "item_max": ITEM_MAX,
        "video_formats": list(VIDEO_FORMATS),
        "video_creator_formats": list(VIDEO_CREATOR_FORMATS),
        "video_starter_max": VIDEO_STARTER_MAX,
        "video_max": VIDEO_MAX,
        "podcast_styles": list(PODCAST_STYLES),
        "podcast_creator_styles": list(PODCAST_CREATOR_STYLES),
        "podcast_starter_max": PODCAST_STARTER_MAX,
        "podcast_max": PODCAST_MAX,
        "journal_styles": list(JOURNAL_STYLES),
        "journal_creator_styles": list(JOURNAL_CREATOR_STYLES),
        "journal_starter_max": JOURNAL_STARTER_MAX,
        "journal_max": JOURNAL_MAX,
        "lesson_styles": list(LESSON_STYLES),
        "lesson_creator_styles": list(LESSON_CREATOR_STYLES),
        "lesson_starter_max": LESSON_STARTER_MAX,
        "lesson_max": LESSON_MAX,
        "quest_styles": list(QUEST_STYLES),
        "quest_creator_styles": list(QUEST_CREATOR_STYLES),
        "quest_starter_max": QUEST_STARTER_MAX,
        "quest_max": QUEST_MAX,
        "press_tones": list(PRESS_TONES),
        "press_creator_tones": list(PRESS_CREATOR_TONES),
        "press_starter_max": PRESS_STARTER_MAX,
        "press_max": PRESS_MAX,
        "debate_styles": list(DEBATE_STYLES),
        "debate_creator_styles": list(DEBATE_CREATOR_STYLES),
        "debate_starter_max": DEBATE_STARTER_MAX,
        "debate_max": DEBATE_MAX,
        "vows_styles": list(VOWS_STYLES),
        "vows_creator_styles": list(VOWS_CREATOR_STYLES),
        "vows_starter_max": VOWS_STARTER_MAX,
        "vows_max": VOWS_MAX,
        "garden_styles": list(GARDEN_STYLES),
        "garden_creator_styles": list(GARDEN_CREATOR_STYLES),
        "garden_starter_max": GARDEN_STARTER_MAX,
        "garden_max": GARDEN_MAX,
        "comic_script_styles": list(COMIC_SCRIPT_STYLES),
        "comic_script_creator_styles": list(COMIC_SCRIPT_CREATOR_STYLES),
        "comic_script_starter_max": COMIC_SCRIPT_STARTER_MAX,
        "comic_script_max": COMIC_SCRIPT_MAX,
        "vocab_styles": list(VOCAB_STYLES),
        "vocab_creator_styles": list(VOCAB_CREATOR_STYLES),
        "vocab_starter_max": VOCAB_STARTER_MAX,
        "vocab_max": VOCAB_MAX,
        "grant_styles": list(GRANT_STYLES),
        "grant_creator_styles": list(GRANT_CREATOR_STYLES),
        "grant_starter_max": GRANT_STARTER_MAX,
        "grant_max": GRANT_MAX,
        "book_club_styles": list(BOOK_CLUB_STYLES),
        "book_club_creator_styles": list(BOOK_CLUB_CREATOR_STYLES),
        "book_club_starter_max": BOOK_CLUB_STARTER_MAX,
        "book_club_max": BOOK_CLUB_MAX,
        "pet_care_styles": list(PET_CARE_STYLES),
        "pet_care_creator_styles": list(PET_CARE_CREATOR_STYLES),
        "pet_care_starter_max": PET_CARE_STARTER_MAX,
        "pet_care_max": PET_CARE_MAX,
        "puzzle_styles": list(PUZZLE_STYLES),
        "puzzle_creator_styles": list(PUZZLE_CREATOR_STYLES),
        "puzzle_starter_max": PUZZLE_STARTER_MAX,
        "puzzle_max": PUZZLE_MAX,
        "tongue_styles": list(TONGUE_STYLES),
        "tongue_creator_styles": list(TONGUE_CREATOR_STYLES),
        "tongue_starter_max": TONGUE_STARTER_MAX,
        "tongue_max": TONGUE_MAX,
        "capsule_styles": list(CAPSULE_STYLES),
        "capsule_creator_styles": list(CAPSULE_CREATOR_STYLES),
        "capsule_starter_max": CAPSULE_STARTER_MAX,
        "capsule_max": CAPSULE_MAX,
        "bucket_styles": list(BUCKET_STYLES),
        "bucket_creator_styles": list(BUCKET_CREATOR_STYLES),
        "bucket_starter_max": BUCKET_STARTER_MAX,
        "bucket_max": BUCKET_MAX,
        "meditation_styles": list(MEDITATION_STYLES),
        "meditation_creator_styles": list(MEDITATION_CREATOR_STYLES),
        "meditation_starter_max": MEDITATION_STARTER_MAX,
        "meditation_max": MEDITATION_MAX,
        "trick_styles": list(TRICK_STYLES),
        "trick_creator_styles": list(TRICK_CREATOR_STYLES),
        "trick_starter_max": TRICK_STARTER_MAX,
        "trick_max": TRICK_MAX,
        "board_styles": list(BOARD_STYLES),
        "board_creator_styles": list(BOARD_CREATOR_STYLES),
        "board_starter_max": BOARD_STARTER_MAX,
        "board_max": BOARD_MAX,
        "hashtag_styles": list(HASHTAG_STYLES),
        "hashtag_creator_styles": list(HASHTAG_CREATOR_STYLES),
        "hashtag_starter_max": HASHTAG_STARTER_MAX,
        "hashtag_max": HASHTAG_MAX,
        "fundraiser_styles": list(FUNDRAISER_STYLES),
        "fundraiser_creator_styles": list(FUNDRAISER_CREATOR_STYLES),
        "fundraiser_starter_max": FUNDRAISER_STARTER_MAX,
        "fundraiser_max": FUNDRAISER_MAX,
        "business_plan_styles": list(BUSINESS_PLAN_STYLES),
        "business_plan_creator_styles": list(BUSINESS_PLAN_CREATOR_STYLES),
        "business_plan_starter_max": BUSINESS_PLAN_STARTER_MAX,
        "business_plan_max": BUSINESS_PLAN_MAX,
        "coding_challenge_styles": list(CODING_CHALLENGE_STYLES),
        "coding_challenge_creator_styles": list(CODING_CHALLENGE_CREATOR_STYLES),
        "coding_challenge_starter_max": CODING_CHALLENGE_STARTER_MAX,
        "coding_challenge_max": CODING_CHALLENGE_MAX,
        "phrasebook_styles": list(PHRASEBOOK_STYLES),
        "phrasebook_creator_styles": list(PHRASEBOOK_CREATOR_STYLES),
        "phrasebook_starter_max": PHRASEBOOK_STARTER_MAX,
        "phrasebook_max": PHRASEBOOK_MAX,
        "science_experiment_styles": list(SCIENCE_EXPERIMENT_STYLES),
        "science_experiment_creator_styles": list(SCIENCE_EXPERIMENT_CREATOR_STYLES),
        "science_experiment_starter_max": SCIENCE_EXPERIMENT_STARTER_MAX,
        "science_experiment_max": SCIENCE_EXPERIMENT_MAX,
        "art_challenge_styles": list(ART_CHALLENGE_STYLES),
        "art_challenge_creator_styles": list(ART_CHALLENGE_CREATOR_STYLES),
        "art_challenge_starter_max": ART_CHALLENGE_STARTER_MAX,
        "art_challenge_max": ART_CHALLENGE_MAX,
        "dance_routine_styles": list(DANCE_ROUTINE_STYLES),
        "dance_routine_creator_styles": list(DANCE_ROUTINE_CREATOR_STYLES),
        "dance_routine_starter_max": DANCE_ROUTINE_STARTER_MAX,
        "dance_routine_max": DANCE_ROUTINE_MAX,
        "craft_project_styles": list(CRAFT_PROJECT_STYLES),
        "craft_project_creator_styles": list(CRAFT_PROJECT_CREATOR_STYLES),
        "craft_project_starter_max": CRAFT_PROJECT_STARTER_MAX,
        "craft_project_max": CRAFT_PROJECT_MAX,
        "superhero_styles": list(SUPERHERO_STYLES),
        "superhero_creator_styles": list(SUPERHERO_CREATOR_STYLES),
        "superhero_starter_max": SUPERHERO_STARTER_MAX,
        "superhero_max": SUPERHERO_MAX,
        "mocktail_styles": list(MOCKTAIL_STYLES),
        "mocktail_creator_styles": list(MOCKTAIL_CREATOR_STYLES),
        "mocktail_starter_max": MOCKTAIL_STARTER_MAX,
        "mocktail_max": MOCKTAIL_MAX,
        "fortune_cookie_styles": list(FORTUNE_COOKIE_STYLES),
        "fortune_cookie_creator_styles": list(FORTUNE_COOKIE_CREATOR_STYLES),
        "fortune_cookie_starter_max": FORTUNE_COOKIE_STARTER_MAX,
        "fortune_cookie_max": FORTUNE_COOKIE_MAX,
        "camping_guide_styles": list(CAMPING_GUIDE_STYLES),
        "camping_guide_creator_styles": list(CAMPING_GUIDE_CREATOR_STYLES),
        "camping_guide_starter_max": CAMPING_GUIDE_STARTER_MAX,
        "camping_guide_max": CAMPING_GUIDE_MAX,
        "compliment_styles": list(COMPLIMENT_STYLES),
        "compliment_creator_styles": list(COMPLIMENT_CREATOR_STYLES),
        "compliment_starter_max": COMPLIMENT_STARTER_MAX,
        "compliment_max": COMPLIMENT_MAX,
        "picnic_plan_styles": list(PICNIC_PLAN_STYLES),
        "picnic_plan_creator_styles": list(PICNIC_PLAN_CREATOR_STYLES),
        "picnic_plan_starter_max": PICNIC_PLAN_STARTER_MAX,
        "picnic_plan_max": PICNIC_PLAN_MAX,
        "stargazing_styles": list(STARGAZING_STYLES),
        "stargazing_creator_styles": list(STARGAZING_CREATOR_STYLES),
        "stargazing_starter_max": STARGAZING_STARTER_MAX,
        "stargazing_max": STARGAZING_MAX,
        "photo_challenge_styles": list(PHOTO_CHALLENGE_STYLES),
        "photo_challenge_creator_styles": list(PHOTO_CHALLENGE_CREATOR_STYLES),
        "photo_challenge_starter_max": PHOTO_CHALLENGE_STARTER_MAX,
        "photo_challenge_max": PHOTO_CHALLENGE_MAX,
        "kindness_challenge_styles": list(KINDNESS_CHALLENGE_STYLES),
        "kindness_challenge_creator_styles": list(KINDNESS_CHALLENGE_CREATOR_STYLES),
        "kindness_challenge_starter_max": KINDNESS_CHALLENGE_STARTER_MAX,
        "kindness_challenge_max": KINDNESS_CHALLENGE_MAX,
        "karaoke_night_styles": list(KARAOKE_NIGHT_STYLES),
        "karaoke_night_creator_styles": list(KARAOKE_NIGHT_CREATOR_STYLES),
        "karaoke_night_starter_max": KARAOKE_NIGHT_STARTER_MAX,
        "karaoke_night_max": KARAOKE_NIGHT_MAX,
        "puppet_show_styles": list(PUPPET_SHOW_STYLES),
        "puppet_show_creator_styles": list(PUPPET_SHOW_CREATOR_STYLES),
        "puppet_show_starter_max": PUPPET_SHOW_STARTER_MAX,
        "puppet_show_max": PUPPET_SHOW_MAX,
        "party_plan_styles": list(PARTY_PLAN_STYLES),
        "party_plan_creator_styles": list(PARTY_PLAN_CREATOR_STYLES),
        "party_plan_starter_max": PARTY_PLAN_STARTER_MAX,
        "party_plan_max": PARTY_PLAN_MAX,
        "campfire_story_styles": list(CAMPFIRE_STORY_STYLES),
        "campfire_story_creator_styles": list(CAMPFIRE_STORY_CREATOR_STYLES),
        "campfire_story_starter_max": CAMPFIRE_STORY_STARTER_MAX,
        "campfire_story_max": CAMPFIRE_STORY_MAX,
        "treasure_map_styles": list(TREASURE_MAP_STYLES),
        "treasure_map_creator_styles": list(TREASURE_MAP_CREATOR_STYLES),
        "treasure_map_starter_max": TREASURE_MAP_STARTER_MAX,
        "treasure_map_max": TREASURE_MAP_MAX,
        "robot_design_styles": list(ROBOT_DESIGN_STYLES),
        "robot_design_creator_styles": list(ROBOT_DESIGN_CREATOR_STYLES),
        "robot_design_starter_max": ROBOT_DESIGN_STARTER_MAX,
        "robot_design_max": ROBOT_DESIGN_MAX,
        "game_night_styles": list(GAME_NIGHT_STYLES),
        "game_night_creator_styles": list(GAME_NIGHT_CREATOR_STYLES),
        "game_night_starter_max": GAME_NIGHT_STARTER_MAX,
        "game_night_max": GAME_NIGHT_MAX,
        "lullaby_styles": list(LULLABY_STYLES),
        "lullaby_creator_styles": list(LULLABY_CREATOR_STYLES),
        "lullaby_starter_max": LULLABY_STARTER_MAX,
        "lullaby_max": LULLABY_MAX,
        "talent_show_styles": list(TALENT_SHOW_STYLES),
        "talent_show_creator_styles": list(TALENT_SHOW_CREATOR_STYLES),
        "talent_show_starter_max": TALENT_SHOW_STARTER_MAX,
        "talent_show_max": TALENT_SHOW_MAX,
        "sleepover_plan_styles": list(SLEEPOVER_PLAN_STYLES),
        "sleepover_plan_creator_styles": list(SLEEPOVER_PLAN_CREATOR_STYLES),
        "sleepover_plan_starter_max": SLEEPOVER_PLAN_STARTER_MAX,
        "sleepover_plan_max": SLEEPOVER_PLAN_MAX,
        "snow_day_plan_styles": list(SNOW_DAY_PLAN_STYLES),
        "snow_day_plan_creator_styles": list(SNOW_DAY_PLAN_CREATOR_STYLES),
        "snow_day_plan_starter_max": SNOW_DAY_PLAN_STARTER_MAX,
        "snow_day_plan_max": SNOW_DAY_PLAN_MAX,
        "treehouse_design_styles": list(TREEHOUSE_DESIGN_STYLES),
        "treehouse_design_creator_styles": list(TREEHOUSE_DESIGN_CREATOR_STYLES),
        "treehouse_design_starter_max": TREEHOUSE_DESIGN_STARTER_MAX,
        "treehouse_design_max": TREEHOUSE_DESIGN_MAX,
        "secret_handshake_styles": list(SECRET_HANDSHAKE_STYLES),
        "secret_handshake_creator_styles": list(SECRET_HANDSHAKE_CREATOR_STYLES),
        "secret_handshake_starter_max": SECRET_HANDSHAKE_STARTER_MAX,
        "secret_handshake_max": SECRET_HANDSHAKE_MAX,
        "parade_plan_styles": list(PARADE_PLAN_STYLES),
        "parade_plan_creator_styles": list(PARADE_PLAN_CREATOR_STYLES),
        "parade_plan_starter_max": PARADE_PLAN_STARTER_MAX,
        "parade_plan_max": PARADE_PLAN_MAX,
        "beach_day_plan_styles": list(BEACH_DAY_PLAN_STYLES),
        "beach_day_plan_creator_styles": list(BEACH_DAY_PLAN_CREATOR_STYLES),
        "beach_day_plan_starter_max": BEACH_DAY_PLAN_STARTER_MAX,
        "beach_day_plan_max": BEACH_DAY_PLAN_MAX,
        "blanket_fort_styles": list(BLANKET_FORT_STYLES),
        "blanket_fort_creator_styles": list(BLANKET_FORT_CREATOR_STYLES),
        "blanket_fort_starter_max": BLANKET_FORT_STARTER_MAX,
        "blanket_fort_max": BLANKET_FORT_MAX,
        "lemonade_stand_styles": list(LEMONADE_STAND_STYLES),
        "lemonade_stand_creator_styles": list(LEMONADE_STAND_CREATOR_STYLES),
        "lemonade_stand_starter_max": LEMONADE_STAND_STARTER_MAX,
        "lemonade_stand_max": LEMONADE_STAND_MAX,
        "kite_design_styles": list(KITE_DESIGN_STYLES),
        "kite_design_creator_styles": list(KITE_DESIGN_CREATOR_STYLES),
        "kite_design_starter_max": KITE_DESIGN_STARTER_MAX,
        "kite_design_max": KITE_DESIGN_MAX,
        "rain_day_plan_styles": list(RAIN_DAY_PLAN_STYLES),
        "rain_day_plan_creator_styles": list(RAIN_DAY_PLAN_CREATOR_STYLES),
        "rain_day_plan_starter_max": RAIN_DAY_PLAN_STARTER_MAX,
        "rain_day_plan_max": RAIN_DAY_PLAN_MAX,
        "club_rules_styles": list(CLUB_RULES_STYLES),
        "club_rules_creator_styles": list(CLUB_RULES_CREATOR_STYLES),
        "club_rules_starter_max": CLUB_RULES_STARTER_MAX,
        "club_rules_max": CLUB_RULES_MAX,
        "snow_globe_styles": list(SNOW_GLOBE_STYLES),
        "snow_globe_creator_styles": list(SNOW_GLOBE_CREATOR_STYLES),
        "snow_globe_starter_max": SNOW_GLOBE_STARTER_MAX,
        "snow_globe_max": SNOW_GLOBE_MAX,
        "paper_airplane_styles": list(PAPER_AIRPLANE_STYLES),
        "paper_airplane_creator_styles": list(PAPER_AIRPLANE_CREATOR_STYLES),
        "paper_airplane_starter_max": PAPER_AIRPLANE_STARTER_MAX,
        "paper_airplane_max": PAPER_AIRPLANE_MAX,
        "fortune_teller_styles": list(FORTUNE_TELLER_STYLES),
        "fortune_teller_creator_styles": list(FORTUNE_TELLER_CREATOR_STYLES),
        "fortune_teller_starter_max": FORTUNE_TELLER_STARTER_MAX,
        "fortune_teller_max": FORTUNE_TELLER_MAX,
        "magic_potion_styles": list(MAGIC_POTION_STYLES),
        "magic_potion_creator_styles": list(MAGIC_POTION_CREATOR_STYLES),
        "magic_potion_starter_max": MAGIC_POTION_STARTER_MAX,
        "magic_potion_max": MAGIC_POTION_MAX,
        "dragon_egg_styles": list(DRAGON_EGG_STYLES),
        "dragon_egg_creator_styles": list(DRAGON_EGG_CREATOR_STYLES),
        "dragon_egg_starter_max": DRAGON_EGG_STARTER_MAX,
        "dragon_egg_max": DRAGON_EGG_MAX,
        "secret_code_styles": list(SECRET_CODE_STYLES),
        "secret_code_creator_styles": list(SECRET_CODE_CREATOR_STYLES),
        "secret_code_starter_max": SECRET_CODE_STARTER_MAX,
        "secret_code_max": SECRET_CODE_MAX,
        "provider_note": CLOUDFLARE_PROVIDER_NOTE + " " + IMAGE_PROVIDER_NOTE,
    }


# ------------------------------------------------------------- image makers
def _clean_prompt(prompt: str) -> str:
    clean = " ".join((prompt or "").split()).strip()
    if not clean:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="prompt must not be empty",
        )
    return clean[:400]


def generate_image(
    db: Session,
    user: m.User,
    *,
    kind: str,
    prompt: str,
    style: str | None = None,
    title: str | None = None,
    meta: dict | None = None,
) -> m.AiCreation:
    """Generate one maker image (logo/sticker/profile_pic/meme base).

    Enforces the maker's feature flag, style gating, and the daily
    image cap, then makes the real provider call. Failures raise
    honest HTTP errors and create no row.
    """
    maker = maker_or_422(kind)
    if maker["media"] != "image":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"{maker['label']} is a text maker, not an image maker",
        )
    plans.require_feature(db, user, maker["feature"])
    style_key = resolve_style(db, user, kind, style)
    clean = _clean_prompt(prompt)
    require_budget(db, user, "image")
    width, height = maker.get("size") or IMAGE_SIZE
    aspect = maker.get("aspect") or IMAGE_ASPECT
    full_prompt = f"{clean}, {maker['styles'][style_key]['suffix']}, {maker['prompt_tail']}"
    try:
        image_bytes, content_type, url, provider, license_ = _fetch_image(full_prompt, width, height)
    except Exception:
        raise  # never charged (deferred charge only on success)
    row = m.AiCreation(
        user_id=user.id,
        kind=kind,
        title=(title or clean)[:200],
        prompt=clean,
        style=style_key,
        aspect=aspect,
        width=width,
        height=height,
        provider=provider,
        provider_url=url,
        license=license_,
        content_type=content_type,
        image_bytes=image_bytes,
        meta=meta or {},
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    try:
        from core import activity_learning
        activity_learning.record_activity(
            db, user, surface="makers", action=kind,
            capability="image", provider=provider, ok=True,
            preferences={"style": style_key, "kind": kind,
                         "aspect": aspect})
    except Exception:
        pass
    return row


def bake_meme_text(image_bytes: bytes, top_text: str, bottom_text: str) -> tuple[bytes, bool]:
    """Bake meme caption text into the image with Pillow.

    Returns (bytes, baked). If Pillow is unavailable or the bytes do
    not decode, returns the original bytes with baked=False — the
    caption is still saved in meta and the UI labels it honestly.
    """
    top = " ".join((top_text or "").split()).strip().upper()[:80]
    bottom = " ".join((bottom_text or "").split()).strip().upper()[:80]
    if not top and not bottom:
        return image_bytes, False
    try:
        from PIL import Image, ImageDraw, ImageFont
    except Exception:  # noqa: BLE001 - Pillow optional at runtime
        return image_bytes, False
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception:  # noqa: BLE001
        return image_bytes, False
    draw = ImageDraw.Draw(img)
    w, h = img.size

    def font_for(text: str):
        size = max(28, w // 11)
        while size > 18:
            try:
                font = ImageFont.truetype("DejaVuSans-Bold.ttf", size)
            except Exception:  # noqa: BLE001
                return ImageFont.load_default()
            if draw.textlength(text, font=font) <= w * 0.94:
                return font
            size -= 4
        return font

    def draw_caption(text: str, y: int, anchor_top: bool) -> None:
        if not text:
            return
        font = font_for(text)
        tw = draw.textlength(text, font=font)
        x = (w - tw) / 2
        stroke = max(2, w // 160)
        draw.text((x, y), text, font=font, fill="white",
                  stroke_width=stroke, stroke_fill="black",
                  anchor="la" if anchor_top else "ld")

    margin = max(10, h // 40)
    draw_caption(top, margin, True)
    draw_caption(bottom, h - margin, False)
    out = io.BytesIO()
    img.save(out, format="JPEG", quality=90)
    return out.getvalue(), True


def generate_meme(
    db: Session,
    user: m.User,
    *,
    prompt: str,
    style: str | None = None,
    top_text: str = "",
    bottom_text: str = "",
    ai_caption: bool = False,
) -> m.AiCreation:
    """Meme maker: image + caption baked in.

    With ``ai_caption`` the text model writes the top/bottom lines
    first (fail-fast: no image is generated if the model is not
    connected). User-typed text needs no model call.
    """
    maker = maker_or_422("meme")
    plans.require_feature(db, user, maker["feature"])
    meta: dict = {"ai_caption": bool(ai_caption)}
    if ai_caption:
        top_text, bottom_text = _ai_meme_caption(db, user, prompt)
        meta["caption_provider"] = "gateway"
    row = generate_image(
        db, user, kind="meme", prompt=prompt, style=style,
        title=(top_text or prompt)[:200],
        meta={**meta, "top_text": top_text, "bottom_text": bottom_text},
    )
    baked_bytes, baked = bake_meme_text(row.image_bytes or b"", top_text, bottom_text)
    if baked:
        row.image_bytes = baked_bytes
        row.content_type = "image/jpeg"
    row.meta = {**(row.meta or {}), "text_baked": baked}
    db.commit()
    db.refresh(row)
    return row


# ------------------------------------------- thumbnail + book cover (build 6)
def _bold_font(size: int):
    from PIL import ImageFont

    try:
        return ImageFont.truetype("DejaVuSans-Bold.ttf", size)
    except Exception:  # noqa: BLE001 - fall back to the bitmap font
        return ImageFont.load_default()


def _wrap_lines(draw, text: str, font, max_width: float, max_lines: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        trial = f"{current} {word}".strip()
        if draw.textlength(trial, font=font) <= max_width or not current:
            current = trial
        else:
            lines.append(current)
            current = word
            if len(lines) >= max_lines:
                break
    if current and len(lines) < max_lines:
        lines.append(current)
    return lines[:max_lines]


def bake_thumbnail_title(image_bytes: bytes, title_text: str) -> tuple[bytes, bool]:
    """Bake a bold video title into the bottom of a 16:9 thumbnail."""
    title = " ".join((title_text or "").split()).strip().upper()[:80]
    if not title:
        return image_bytes, False
    try:
        from PIL import Image, ImageDraw
    except Exception:  # noqa: BLE001
        return image_bytes, False
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception:  # noqa: BLE001
        return image_bytes, False
    w, h = img.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    band_top = int(h * 0.58)
    for y in range(band_top, h):
        alpha = int(200 * (y - band_top) / max(1, h - band_top))
        odraw.line([(0, y), (w, y)], fill=(5, 0, 20, alpha))
    img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
    draw = ImageDraw.Draw(img)
    size = max(30, w // 13)
    while size > 20:
        font = _bold_font(size)
        lines = _wrap_lines(draw, title, font, w * 0.92, 3)
        if len(lines) <= 2 or size <= 24:
            break
        size -= 4
    line_h = int(size * 1.15)
    y = h - max(12, h // 24) - line_h * len(lines)
    for line in lines:
        draw.text((w // 2, y), line, font=font, fill="white",
                  stroke_width=max(2, w // 200), stroke_fill="black", anchor="ma")
        y += line_h
    out = io.BytesIO()
    img.save(out, format="JPEG", quality=90)
    return out.getvalue(), True


def bake_book_cover_text(
    image_bytes: bytes, title_text: str, author: str
) -> tuple[bytes, bool]:
    """Bake title (top) + author (bottom) into a portrait book cover."""
    title = " ".join((title_text or "").split()).strip()[:80]
    author_clean = " ".join((author or "").split()).strip()[:60]
    if not title and not author_clean:
        return image_bytes, False
    try:
        from PIL import Image, ImageDraw
    except Exception:  # noqa: BLE001
        return image_bytes, False
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception:  # noqa: BLE001
        return image_bytes, False
    w, h = img.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    for y in range(0, int(h * 0.34)):
        alpha = int(170 * (1 - y / max(1, int(h * 0.34))))
        odraw.line([(0, y), (w, y)], fill=(5, 0, 20, alpha))
    for y in range(int(h * 0.86), h):
        alpha = int(170 * (y - int(h * 0.86)) / max(1, h - int(h * 0.86)))
        odraw.line([(0, y), (w, y)], fill=(5, 0, 20, alpha))
    img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
    draw = ImageDraw.Draw(img)
    if title:
        size = max(30, w // 9)
        while size > 20:
            font = _bold_font(size)
            lines = _wrap_lines(draw, title.upper(), font, w * 0.9, 4)
            if len(lines) <= 3 or size <= 24:
                break
            size -= 4
        line_h = int(size * 1.18)
        y = max(16, h // 28)
        for line in lines:
            draw.text((w // 2, y), line, font=font, fill="white",
                      stroke_width=max(2, w // 180), stroke_fill="black", anchor="ma")
            y += line_h
    if author_clean:
        font = _bold_font(max(20, w // 16))
        draw.text((w // 2, h - max(16, h // 28)), author_clean.upper(), font=font,
                  fill="white", stroke_width=max(2, w // 220), stroke_fill="black",
                  anchor="md")
    out = io.BytesIO()
    img.save(out, format="JPEG", quality=90)
    return out.getvalue(), True


def generate_thumbnail(
    db: Session,
    user: m.User,
    *,
    prompt: str,
    style: str | None = None,
    title_text: str = "",
) -> m.AiCreation:
    """Thumbnail maker: 16:9 image + bold title baked in."""
    title_clean = " ".join((title_text or "").split()).strip()[:80]
    row = generate_image(
        db, user, kind="thumbnail", prompt=prompt, style=style,
        title=(title_clean or prompt)[:200],
        meta={"title_text": title_clean},
    )
    baked_bytes, baked = bake_thumbnail_title(
        row.image_bytes or b"", title_clean or prompt)
    if baked:
        row.image_bytes = baked_bytes
        row.content_type = "image/jpeg"
    row.meta = {**(row.meta or {}), "text_baked": baked}
    db.commit()
    db.refresh(row)
    return row


def generate_book_cover(
    db: Session,
    user: m.User,
    *,
    prompt: str,
    style: str | None = None,
    title_text: str = "",
    author: str = "",
) -> m.AiCreation:
    """Book cover maker: portrait image + title/author baked in."""
    title_clean = " ".join((title_text or "").split()).strip()[:80]
    author_clean = " ".join((author or "").split()).strip()[:60]
    row = generate_image(
        db, user, kind="book_cover", prompt=prompt, style=style,
        title=(title_clean or prompt)[:200],
        meta={"title_text": title_clean, "author": author_clean},
    )
    baked_bytes, baked = bake_book_cover_text(
        row.image_bytes or b"", title_clean or prompt, author_clean)
    if baked:
        row.image_bytes = baked_bytes
        row.content_type = "image/jpeg"
    row.meta = {**(row.meta or {}), "text_baked": baked}
    db.commit()
    db.refresh(row)
    return row


# --------------------------------- coloring page / flyer / card (build 7)
def bake_flyer_text(
    image_bytes: bytes, headline: str, details: str
) -> tuple[bytes, bool]:
    """Bake headline (top) + event details (bottom) into a flyer."""
    head = " ".join((headline or "").split()).strip()[:80]
    det = " ".join((details or "").split()).strip()[:140]
    if not head and not det:
        return image_bytes, False
    try:
        from PIL import Image, ImageDraw
    except Exception:  # noqa: BLE001
        return image_bytes, False
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception:  # noqa: BLE001
        return image_bytes, False
    w, h = img.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    for y in range(0, int(h * 0.36)):
        alpha = int(180 * (1 - y / max(1, int(h * 0.36))))
        odraw.line([(0, y), (w, y)], fill=(5, 0, 20, alpha))
    for y in range(int(h * 0.78), h):
        alpha = int(190 * (y - int(h * 0.78)) / max(1, h - int(h * 0.78)))
        odraw.line([(0, y), (w, y)], fill=(5, 0, 20, alpha))
    img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
    draw = ImageDraw.Draw(img)
    if head:
        size = max(30, w // 9)
        while size > 20:
            font = _bold_font(size)
            lines = _wrap_lines(draw, head.upper(), font, w * 0.9, 4)
            if len(lines) <= 3 or size <= 24:
                break
            size -= 4
        line_h = int(size * 1.18)
        y = max(16, h // 28)
        for line in lines:
            draw.text((w // 2, y), line, font=font, fill="white",
                      stroke_width=max(2, w // 180), stroke_fill="black", anchor="ma")
            y += line_h
    if det:
        font = _bold_font(max(18, w // 18))
        lines = _wrap_lines(draw, det, font, w * 0.9, 3)
        line_h = int(max(18, w // 18) * 1.25)
        y = h - max(14, h // 32) - line_h * len(lines)
        for line in lines:
            draw.text((w // 2, y), line, font=font, fill="white",
                      stroke_width=max(2, w // 240), stroke_fill="black", anchor="ma")
            y += line_h
    out = io.BytesIO()
    img.save(out, format="JPEG", quality=90)
    return out.getvalue(), True


def bake_business_card_text(
    image_bytes: bytes, name: str, role_line: str, contact: str
) -> tuple[bytes, bool]:
    """Bake name + role + contact (left side) into a business card."""
    name_clean = " ".join((name or "").split()).strip()[:60]
    role_clean = " ".join((role_line or "").split()).strip()[:80]
    contact_clean = " ".join((contact or "").split()).strip()[:80]
    if not name_clean and not role_clean and not contact_clean:
        return image_bytes, False
    try:
        from PIL import Image, ImageDraw
    except Exception:  # noqa: BLE001
        return image_bytes, False
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception:  # noqa: BLE001
        return image_bytes, False
    w, h = img.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    for x in range(0, int(w * 0.72)):
        alpha = int(185 * (1 - x / max(1, int(w * 0.72))))
        odraw.line([(x, 0), (x, h)], fill=(5, 0, 20, alpha))
    img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
    draw = ImageDraw.Draw(img)
    x = max(20, w // 18)
    y = int(h * 0.30)
    if name_clean:
        size = max(28, w // 15)
        while size > 20:
            font = _bold_font(size)
            if draw.textlength(name_clean, font=font) <= w * 0.66 or size <= 24:
                break
            size -= 3
        draw.text((x, y), name_clean, font=font, fill="white",
                  stroke_width=max(2, w // 260), stroke_fill="black", anchor="la")
        y += int(size * 1.35)
    for line_text in (role_clean, contact_clean):
        if not line_text:
            continue
        font = _bold_font(max(17, w // 30))
        for line in _wrap_lines(draw, line_text, font, w * 0.66, 2):
            draw.text((x, y), line, font=font, fill="white",
                      stroke_width=max(1, w // 320), stroke_fill="black", anchor="la")
            y += int(max(17, w // 30) * 1.3)
    out = io.BytesIO()
    img.save(out, format="JPEG", quality=90)
    return out.getvalue(), True


def generate_coloring_page(
    db: Session,
    user: m.User,
    *,
    prompt: str,
    style: str | None = None,
) -> m.AiCreation:
    """Coloring page maker: printable portrait line art."""
    return generate_image(db, user, kind="coloring_page", prompt=prompt, style=style)


def generate_flyer(
    db: Session,
    user: m.User,
    *,
    prompt: str,
    style: str | None = None,
    headline: str = "",
    details: str = "",
) -> m.AiCreation:
    """Flyer/invitation maker: portrait art + headline/details baked in."""
    head_clean = " ".join((headline or "").split()).strip()[:80]
    det_clean = " ".join((details or "").split()).strip()[:140]
    row = generate_image(
        db, user, kind="flyer", prompt=prompt, style=style,
        title=(head_clean or prompt)[:200],
        meta={"headline": head_clean, "details": det_clean},
    )
    baked_bytes, baked = bake_flyer_text(
        row.image_bytes or b"", head_clean or prompt, det_clean)
    if baked:
        row.image_bytes = baked_bytes
        row.content_type = "image/jpeg"
    row.meta = {**(row.meta or {}), "text_baked": baked}
    db.commit()
    db.refresh(row)
    return row


def generate_business_card(
    db: Session,
    user: m.User,
    *,
    prompt: str,
    style: str | None = None,
    name: str = "",
    role_line: str = "",
    contact: str = "",
) -> m.AiCreation:
    """Business card maker: landscape art + name/role/contact baked in."""
    name_clean = " ".join((name or "").split()).strip()[:60]
    role_clean = " ".join((role_line or "").split()).strip()[:80]
    contact_clean = " ".join((contact or "").split()).strip()[:80]
    row = generate_image(
        db, user, kind="business_card", prompt=prompt, style=style,
        title=(name_clean or prompt)[:200],
        meta={"name": name_clean, "role_line": role_clean, "contact": contact_clean},
    )
    baked_bytes, baked = bake_business_card_text(
        row.image_bytes or b"", name_clean or prompt, role_clean, contact_clean)
    if baked:
        row.image_bytes = baked_bytes
        row.content_type = "image/jpeg"
    row.meta = {**(row.meta or {}), "text_baked": baked}
    db.commit()
    db.refresh(row)
    return row


# ----------------- greeting card / tattoo / interior / pet (build 8)
def bake_greeting_card_text(
    image_bytes: bytes, message: str, from_line: str
) -> tuple[bytes, bool]:
    """Bake the card message (lower half) + from-line into the art."""
    msg = " ".join((message or "").split()).strip()[:120]
    frm = " ".join((from_line or "").split()).strip()[:60]
    if not msg and not frm:
        return image_bytes, False
    try:
        from PIL import Image, ImageDraw
    except Exception:  # noqa: BLE001
        return image_bytes, False
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception:  # noqa: BLE001
        return image_bytes, False
    w, h = img.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    for y in range(int(h * 0.55), h):
        alpha = int(190 * (y - int(h * 0.55)) / max(1, h - int(h * 0.55)))
        odraw.line([(0, y), (w, y)], fill=(5, 0, 20, alpha))
    img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
    draw = ImageDraw.Draw(img)
    if msg:
        size = max(30, w // 10)
        while size > 20:
            font = _bold_font(size)
            lines = _wrap_lines(draw, msg, font, w * 0.88, 5)
            if len(lines) <= 4 or size <= 24:
                break
            size -= 4
        line_h = int(size * 1.2)
        y = int(h * 0.66)
        for line in lines:
            draw.text((w // 2, y), line, font=font, fill="white",
                      stroke_width=max(2, w // 180), stroke_fill="black", anchor="ma")
            y += line_h
    if frm:
        font = _bold_font(max(18, w // 18))
        draw.text((w // 2, h - max(14, h // 32)), frm, font=font, fill="white",
                  stroke_width=max(2, w // 240), stroke_fill="black", anchor="md")
    out = io.BytesIO()
    img.save(out, format="JPEG", quality=90)
    return out.getvalue(), True


def generate_greeting_card(
    db: Session,
    user: m.User,
    *,
    prompt: str,
    style: str | None = None,
    message: str = "",
    from_line: str = "",
) -> m.AiCreation:
    """Greeting card maker: portrait art + message/from-line baked in."""
    msg_clean = " ".join((message or "").split()).strip()[:120]
    from_clean = " ".join((from_line or "").split()).strip()[:60]
    row = generate_image(
        db, user, kind="greeting_card", prompt=prompt, style=style,
        title=(msg_clean or prompt)[:200],
        meta={"message": msg_clean, "from_line": from_clean},
    )
    baked_bytes, baked = bake_greeting_card_text(
        row.image_bytes or b"", msg_clean or prompt, from_clean)
    if baked:
        row.image_bytes = baked_bytes
        row.content_type = "image/jpeg"
    row.meta = {**(row.meta or {}), "text_baked": baked}
    db.commit()
    db.refresh(row)
    return row


def generate_tattoo_design(
    db: Session,
    user: m.User,
    *,
    prompt: str,
    style: str | None = None,
) -> m.AiCreation:
    """Tattoo design maker: flash-sheet art on a plain background."""
    return generate_image(db, user, kind="tattoo_design", prompt=prompt, style=style)


def generate_interior_design(
    db: Session,
    user: m.User,
    *,
    prompt: str,
    style: str | None = None,
) -> m.AiCreation:
    """Interior design visualizer: 16:9 room render."""
    return generate_image(db, user, kind="interior_design", prompt=prompt, style=style)


def generate_icon_pack(db: Session, user: m.User, prompt: str, style: str | None = None) -> m.AiCreation:
    return generate_image(db, user, kind="icon_pack", prompt=prompt, style=style)


# ------------------------------------------- launcher theme maker (build 10)
#: App slots the derived icon tiles are named for in the export pack.
LAUNCHER_ICON_APPS = (
    "phone", "messages", "camera", "photos", "browser", "mail",
    "music", "maps", "clock", "weather", "notes", "settings",
)


def _launcher_palette(image_bytes: bytes) -> list[str]:
    """Dominant colors of the generated art (hex), Pillow quantize.

    Falls back to the Galaxy palette when the bytes do not decode —
    the meta records which happened, honestly."""
    try:
        from PIL import Image

        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        small = img.resize((64, 64)).quantize(colors=5).convert("RGB")
        colors = sorted(small.getcolors(64 * 64) or [], reverse=True)
        palette = ["#%02x%02x%02x" % rgb for _count, rgb in colors[:5]]
        if palette:
            return palette
    except Exception:  # noqa: BLE001 - palette is best-effort styling
        pass
    return ["#7c3aed", "#d946ef", "#22d3ee", "#0a0a18", "#f5c542"]


def generate_launcher_theme(db: Session, user: m.User, prompt: str,
                            style: str | None = None) -> m.AiCreation:
    """Maker #24: AI home-screen art -> exportable launcher theme pack.

    One real provider generation (counts once against the image
    cap). Palette + widget styling are derived from the generated
    art and stored in meta; the ZIP pack is assembled on download
    by :func:`build_launcher_pack_zip`."""
    row = generate_image(db, user, kind="launcher_theme", prompt=prompt, style=style)
    palette = _launcher_palette(row.image_bytes or b"")
    row.meta = {
        **(row.meta or {}),
        "pack": {
            "wallpaper": "wallpaper.jpg",
            "icons": [f"icons/{app}.png" for app in LAUNCHER_ICON_APPS],
            "widget_style": "widget-style.json",
            "palette": palette,
            "widget": {
                "background": palette[-1] if len(palette) > 3 else "#0a0a18",
                "accent": palette[0],
                "accent_2": palette[1] if len(palette) > 1 else palette[0],
                "text": "#ffffff",
                "corner_radius_dp": 24,
                "opacity": 0.82,
            },
            "note": ("Wallpaper is the real AI generation; icon tiles are "
                     "derived from that art so the whole home screen matches."),
        },
    }
    db.commit()
    db.refresh(row)
    return row


def build_launcher_pack_zip(row: m.AiCreation) -> bytes:
    """Assemble the downloadable theme pack ZIP for a launcher row."""
    import json as _json
    import zipfile

    pack = (row.meta or {}).get("pack") or {}
    palette = pack.get("palette") or _launcher_palette(row.image_bytes or b"")
    widget = pack.get("widget") or {}
    buf = io.BytesIO()
    icons_made = 0
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("wallpaper.jpg", row.image_bytes or b"")
        try:
            from PIL import Image, ImageDraw

            img = Image.open(io.BytesIO(row.image_bytes or b"")).convert("RGB")
            w, h = img.size
            tile = max(64, min(w, h) // 3)
            for i, app in enumerate(LAUNCHER_ICON_APPS):
                # Deterministic crop positions spread over the art.
                x = (i % 3) * max(1, (w - tile) // 2)
                y = (i // 3) * max(1, (h - tile) // 3)
                icon = img.crop((x, y, x + tile, y + tile)).resize((192, 192))
                mask = Image.new("L", (192, 192), 0)
                ImageDraw.Draw(mask).rounded_rectangle(
                    (0, 0, 192, 192), radius=44, fill=255)
                out = Image.new("RGBA", (192, 192), (0, 0, 0, 0))
                out.paste(icon, (0, 0), mask)
                ibuf = io.BytesIO()
                out.save(ibuf, format="PNG")
                zf.writestr(f"icons/{app}.png", ibuf.getvalue())
                icons_made += 1
        except Exception:  # noqa: BLE001 - pack still ships wallpaper+style
            icons_made = 0
        zf.writestr("widget-style.json", _json.dumps(
            {"palette": palette, "widget": widget}, indent=2))
        zf.writestr("theme.json", _json.dumps({
            "name": row.title or "Magic of AI launcher theme",
            "style": row.style, "prompt": row.prompt,
            "provider": row.provider, "license": row.license,
            "wallpaper": "wallpaper.jpg",
            "icons": [f"icons/{a}.png" for a in LAUNCHER_ICON_APPS][:icons_made],
            "widget_style": "widget-style.json",
        }, indent=2))
        zf.writestr("README.txt", (
            "Magic of AI — Phone Launcher Theme Pack\n"
            "=======================================\n\n"
            "wallpaper.jpg      Set as your home-screen (and lock-screen) wallpaper.\n"
            "icons/*.png        Matching icon tiles derived from the wallpaper art.\n"
            "                   Android: long-press an app icon > Edit/pencil > pick the PNG\n"
            "                   (works in most launchers). iOS: Shortcuts > + > Open App >\n"
            "                   Add to Home Screen > choose the PNG as the icon.\n"
            "widget-style.json  Colors/radius to match your clock & weather widgets\n"
            "                   to the theme (palette pulled from the generated art).\n\n"
            "Honest note: the wallpaper is a real AI generation (free tier, max\n"
            "768px long side, small provider logo may appear). Icons are derived\n"
            "from that art so everything matches.\n"
        ))
    return buf.getvalue()


def generate_pet_portrait(
    db: Session,
    user: m.User,
    *,
    prompt: str,
    style: str | None = None,
) -> m.AiCreation:
    """Pet portrait maker: portrait of the user's pet from a description."""
    return generate_image(db, user, kind="pet_portrait", prompt=prompt, style=style)


# ------------------------------------------------ ringtone maker (build 6)
def _synthesize_voice(db: Session, user: m.User, text: str,
                      what: str = "ringtone") -> tuple[bytes, str]:
    """Real ElevenLabs MP3 for the text, or an honest 503.

    Separate function so tests can swap it deterministically.
    ``what`` names the maker in the honest error (ringtone /
    voice lines)."""
    import base64

    from . import voice

    # Maker charge is deferred to creation success; no gateway credit.
    try:
        result = voice.synthesize(db, user, text, charge_credits=False)
    except Exception:
        raise  # never charged (deferred charge only on success)
    audio_b64 = result.get("audio_b64")
    if result.get("stub") or not audio_b64:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                f"No AI voice is connected yet, so no {what} was made. "
                "Add a free ElevenLabs API key (ELEVENLABS_API_KEY) in "
                "KeyForge to unlock the voice makers. Nothing was faked."
            ),
        )
    return base64.b64decode(audio_b64), str(result.get("provider") or "elevenlabs")


def _synthesize_ringtone(db: Session, user: m.User, phrase: str) -> tuple[bytes, str]:
    """Ringtone voice call (kept as its own seam for tests)."""
    return _synthesize_voice(db, user, phrase, what="ringtone")


def generate_ringtone(
    db: Session,
    user: m.User,
    *,
    phrase: str,
    title: str | None = None,
) -> m.AiCreation:
    """Ringtone maker: phrase -> real voice MP3, saved for download."""
    maker = maker_or_422("ringtone")
    plans.require_feature(db, user, maker["feature"])
    clean = _clean_prompt(phrase)[:200]
    require_budget(db, user, "text")
    audio_bytes, provider = _synthesize_ringtone(db, user, clean)
    row = m.AiCreation(
        user_id=user.id,
        kind="ringtone",
        title=(title or clean)[:200],
        prompt=clean,
        provider=provider,
        license=AUDIO_LICENSE,
        content_type="audio/mpeg",
        image_bytes=audio_bytes,
        text_content=clean,
        meta={"phrase": clean, "format": "mp3"},
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


# -------------------------------------------------------------- text makers
def _generate_text(db: Session, user: m.User, prompt: str) -> tuple[str, str, str]:
    """Real text-model call through the gateway.

    Returns (text, provider, model). Raises an honest 503 when no
    model is connected (gateway stub) — stub text is never returned
    as if it were a real AI result.
    """
    try:
        # Maker charge deferred to creation success (text = 1 credit
        # total as advertised) — suppress gateway_job credit here.
        result = gateway.route_job(db, user, job_type="draft", tier="standard", prompt=prompt,
                                   charge_credits=False)
    except gateway.GatewayError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"The AI model could not run this right now: {exc} Nothing was faked.",
        ) from exc
    if result.get("stub") or not (result.get("output") or "").strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "No AI text model is connected yet, so nothing was generated. "
                "Add a free Gemini API key (GEMINI_API_KEY) in KeyForge to unlock "
                "the text makers. Nothing was faked."
            ),
        )
    return result["output"].strip(), str(result.get("provider")), str(result.get("model"))


def _ai_meme_caption(db: Session, user: m.User, prompt: str) -> tuple[str, str]:
    text, _provider, _model = _generate_text(
        db, user,
        "Write a funny meme caption for an image described as: "
        f"\"{_clean_prompt(prompt)}\". Reply with exactly two lines: "
        "the first line is the TOP text, the second line is the BOTTOM text. "
        "Keep each line under 8 words. No quotes, no labels, nothing else.",
    )
    lines = [ln.strip().strip('"') for ln in text.splitlines() if ln.strip()]
    top = lines[0] if lines else ""
    bottom = lines[1] if len(lines) > 1 else ""
    if not top and not bottom:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI model returned an empty caption, so no meme was generated. Nothing was faked.",
        )
    return top[:80], bottom[:80]


def generate_caption(
    db: Session,
    user: m.User,
    *,
    topic: str,
    platform: str = "instagram",
    tone: str = "funny",
    count: int = 5,
) -> m.AiCreation:
    maker = maker_or_422("caption")
    plans.require_feature(db, user, maker["feature"])
    if platform not in CAPTION_PLATFORMS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"platform must be one of {list(CAPTION_PLATFORMS)}",
        )
    if tone not in CAPTION_TONES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"tone must be one of {list(CAPTION_TONES)}",
        )
    count = max(1, min(10, int(count)))
    clean = _clean_prompt(topic)
    require_budget(db, user, "text")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {tone} social media captions for {platform} about: {clean}. "
        "Number each caption. After the captions, add a line starting with "
        "\"Hashtags:\" followed by 10 relevant hashtags. Keep it punchy and post-ready.",
    )
    row = m.AiCreation(
        user_id=user.id,
        kind="caption",
        title=clean[:200],
        prompt=clean,
        provider=provider,
        license=TEXT_LICENSE,
        text_content=text,
        meta={"platform": platform, "tone": tone, "count": count, "model": model},
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


_IDEA_LINE = re.compile(r"^\s*(?:\d+[.)]\s*)?(?:\*\*)?(.+?)(?:\*\*)?\s*[—–-]\s*(.+)$")


def _parse_story_ideas(text: str) -> list[dict]:
    """Best-effort parse of 'Title — logline' lines from model output."""
    ideas: list[dict] = []
    for line in text.splitlines():
        line = line.strip()
        if not line or line.lower().startswith(("here", "sure", "story ideas")):
            continue
        match = _IDEA_LINE.match(line)
        if match and len(match.group(1)) <= 120:
            ideas.append({"title": match.group(1).strip().strip('"'),
                          "logline": match.group(2).strip()})
    return ideas[:10]


def generate_story_ideas(
    db: Session,
    user: m.User,
    *,
    genre: str = "fantasy",
    spark: str = "",
    count: int = 5,
) -> m.AiCreation:
    maker = maker_or_422("story_idea")
    plans.require_feature(db, user, maker["feature"])
    if genre not in STORY_GENRES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"genre must be one of {list(STORY_GENRES)}",
        )
    count = max(1, min(10, int(count)))
    clean_spark = " ".join((spark or "").split()).strip()[:300]
    require_budget(db, user, "text")
    spark_clause = f" Build them around this spark: {clean_spark}." if clean_spark else ""
    text, provider, model = _generate_text(
        db, user,
        f"Invent {count} original {genre} story ideas.{spark_clause} "
        "Reply with one idea per line in exactly this format: "
        "Title — one-sentence logline. No numbering, no extra commentary.",
    )
    ideas = _parse_story_ideas(text)
    if not ideas:
        # Model answered but not in the asked format — keep the real
        # text as one idea rather than faking a parse.
        ideas = [{"title": f"{genre.title()} story idea", "logline": text[:300]}]
    row = m.AiCreation(
        user_id=user.id,
        kind="story_idea",
        title=f"{genre.title()} story ideas" + (f" — {clean_spark[:60]}" if clean_spark else ""),
        prompt=clean_spark or genre,
        provider=provider,
        license=TEXT_LICENSE,
        text_content=text,
        meta={"genre": genre, "count": count, "model": model, "ideas": ideas},
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def generate_names(
    db: Session,
    user: m.User,
    *,
    category: str = "business",
    vibe: str = "",
    count: int = 10,
) -> m.AiCreation:
    """Name generator: names with one-line meanings (real model)."""
    maker = maker_or_422("name_gen")
    plans.require_feature(db, user, maker["feature"])
    if category not in NAME_CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"category must be one of {list(NAME_CATEGORIES)}",
        )
    count = max(1, min(20, int(count)))
    clean_vibe = " ".join((vibe or "").split()).strip()[:300]
    require_budget(db, user, "text")
    vibe_clause = f" The vibe: {clean_vibe}." if clean_vibe else ""
    text, provider, model = _generate_text(
        db, user,
        f"Invent {count} original {category} names.{vibe_clause} "
        "Reply with one name per line in exactly this format: "
        "Name — one short line on what it means or why it works. "
        "No numbering, no extra commentary.",
    )
    names = [
        {"name": idea["title"], "meaning": idea["logline"]}
        for idea in _parse_story_ideas(text)
    ]
    if not names:
        names = [{"name": f"{category.title()} name", "meaning": text[:300]}]
    row = m.AiCreation(
        user_id=user.id,
        kind="name_gen",
        title=f"{category.title()} names" + (f" — {clean_vibe[:60]}" if clean_vibe else ""),
        prompt=clean_vibe or category,
        provider=provider,
        license=TEXT_LICENSE,
        text_content=text,
        meta={"category": category, "count": count, "model": model, "names": names},
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def generate_prompt_enhance(
    db: Session,
    user: m.User,
    *,
    prompt: str,
    target: str = "image",
) -> m.AiCreation:
    """Prompt enhancer: 3 stronger variants of a rough prompt."""
    maker = maker_or_422("prompt_enhance")
    plans.require_feature(db, user, maker["feature"])
    if target not in PROMPT_TARGETS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"target must be one of {list(PROMPT_TARGETS)}",
        )
    clean = _clean_prompt(prompt)
    require_budget(db, user, "text")
    text, provider, model = _generate_text(
        db, user,
        f"Enhance this {target} prompt: \"{clean}\". "
        f"Write 3 stronger, more detailed {target} prompts that keep the "
        "original idea. Number them 1, 2, 3. Each variant is one paragraph "
        "ready to paste into a generator. No extra commentary.",
    )
    variants = []
    for line in text.splitlines():
        line = line.strip()
        match = re.match(r"^\d+[.)]\s*(.+)$", line)
        if match:
            variants.append(match.group(1).strip().strip('"'))
        elif line and variants:
            variants[-1] = f"{variants[-1]} {line}"
    variants = [v for v in variants if v][:3] or [text]
    row = m.AiCreation(
        user_id=user.id,
        kind="prompt_enhance",
        title=f"Enhanced {target} prompt — {clean[:60]}",
        prompt=clean,
        provider=provider,
        license=TEXT_LICENSE,
        text_content=text,
        meta={"target": target, "model": model, "variants": variants},
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def generate_poem(
    db: Session,
    user: m.User,
    *,
    topic: str,
    form: str = "free_verse",
    mood: str = "heartfelt",
) -> m.AiCreation:
    """Poem + song lyrics maker: real model, form/mood gated by tier."""
    maker = maker_or_422("poem")
    plans.require_feature(db, user, maker["feature"])
    if form not in POEM_FORMS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"form must be one of {list(POEM_FORMS)}",
        )
    if mood not in POEM_MOODS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"mood must be one of {list(POEM_MOODS)}",
        )
    if form in POEM_CREATOR_FORMS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(topic)
    require_budget(db, user, "text")
    form_label = form.replace("_", " ")
    shape = {
        "haiku": "Write a set of 3 haiku (5-7-5 syllables each), separated by blank lines.",
        "kids_rhyme": "Write a short rhyming poem for kids, simple words, 4 verses of 4 lines.",
        "sonnet": "Write a true sonnet: 14 lines in iambic pentameter with a Shakespearean rhyme scheme.",
        "rap": "Write rap verses with a hook: 2 verses of 8 bars and a catchy 4-line hook, labeled [Verse] and [Hook].",
        "song_lyrics": "Write song lyrics with a title, 2 verses and a chorus, labeled [Verse] and [Chorus].",
        "free_verse": "Write a free-verse poem of about 16-24 lines.",
    }[form]
    text, provider, model = _generate_text(
        db, user,
        f"Write an original {mood} {form_label} about: {clean}. {shape} "
        "Start with a short title on the first line. No commentary before or after.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    row = m.AiCreation(
        user_id=user.id,
        kind="poem",
        title=(title_line or f"{form_label.title()} — {clean[:60]}")[:200],
        prompt=clean,
        provider=provider,
        license=TEXT_LICENSE,
        text_content=text,
        meta={"form": form, "mood": mood, "model": model},
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def generate_recipe(
    db: Session,
    user: m.User,
    *,
    ingredients: str,
    cuisine: str = "any",
    diet: str = "none",
    servings: int = 4,
) -> m.AiCreation:
    """Recipe maker: full recipe from ingredients (real model)."""
    maker = maker_or_422("recipe")
    plans.require_feature(db, user, maker["feature"])
    if cuisine not in RECIPE_CUISINES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"cuisine must be one of {list(RECIPE_CUISINES)}",
        )
    if diet not in RECIPE_DIETS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"diet must be one of {list(RECIPE_DIETS)}",
        )
    if diet in RECIPE_CREATOR_DIETS:
        plans.require_feature(db, user, "makers_full")
    servings = max(1, min(12, int(servings)))
    clean = _clean_prompt(ingredients)
    require_budget(db, user, "text")
    cuisine_clause = "" if cuisine == "any" else f" Make it {cuisine} style."
    diet_clause = "" if diet == "none" else f" It must be {diet.replace('_', '-')}."
    text, provider, model = _generate_text(
        db, user,
        f"Invent one delicious recipe using mainly these ingredients: {clean}."
        f"{cuisine_clause}{diet_clause} Serves {servings}. Reply in exactly this shape: "
        "first line the dish name, then a line 'Prep + cook time: ...', then 'Ingredients:' "
        "with one ingredient per line starting with '- ', then 'Steps:' with numbered steps. "
        "Keep it practical for a home cook. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    row = m.AiCreation(
        user_id=user.id,
        kind="recipe",
        title=(title_line or f"Recipe — {clean[:60]}")[:200],
        prompt=clean,
        provider=provider,
        license=TEXT_LICENSE,
        text_content=text,
        meta={"cuisine": cuisine, "diet": diet, "servings": servings, "model": model},
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def generate_workout_plan(
    db: Session,
    user: m.User,
    *,
    goal: str = "get_fit",
    level: str = "beginner",
    days_per_week: int = 3,
    equipment: str = "none",
    focus: str = "",
) -> m.AiCreation:
    """Workout plan maker: structured weekly plan (real model)."""
    maker = maker_or_422("workout_plan")
    plans.require_feature(db, user, maker["feature"])
    if goal not in WORKOUT_GOALS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"goal must be one of {list(WORKOUT_GOALS)}",
        )
    if level not in WORKOUT_LEVELS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"level must be one of {list(WORKOUT_LEVELS)}",
        )
    if equipment not in WORKOUT_EQUIPMENT:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"equipment must be one of {list(WORKOUT_EQUIPMENT)}",
        )
    if level in WORKOUT_CREATOR_LEVELS:
        plans.require_feature(db, user, "makers_full")
    days = max(2, min(6, int(days_per_week)))
    clean_focus = " ".join((focus or "").split()).strip()[:200]
    require_budget(db, user, "text")
    goal_label = goal.replace("_", " ")
    equipment_label = {
        "none": "no equipment (bodyweight only)",
        "dumbbells": "a pair of dumbbells",
        "full_gym": "a full gym",
    }[equipment]
    focus_clause = f" Extra focus: {clean_focus}." if clean_focus else ""
    text, provider, model = _generate_text(
        db, user,
        f"Write a {days}-day-per-week workout plan for a {level} whose goal is to "
        f"{goal_label}, using {equipment_label}.{focus_clause} Reply in exactly this "
        "shape: first line a short plan name, then one section per training day "
        "starting with 'Day N — focus', each exercise on its own line starting with "
        "'- ' including sets and reps or time, then a final line starting with "
        "'Rest + recovery:' with one sentence. Keep it safe and realistic. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    row = m.AiCreation(
        user_id=user.id,
        kind="workout_plan",
        title=(title_line or f"{goal_label.title()} workout plan")[:200],
        prompt=clean_focus or goal_label,
        provider=provider,
        license=TEXT_LICENSE,
        text_content=text,
        meta={"goal": goal, "level": level, "days_per_week": days,
              "equipment": equipment, "model": model},
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def generate_resume(
    db: Session,
    user: m.User,
    *,
    role: str,
    experience: str,
    style: str = "professional",
) -> m.AiCreation:
    """Resume helper: summary + achievement bullets + skills (real model)."""
    maker = maker_or_422("resume")
    plans.require_feature(db, user, maker["feature"])
    if style not in RESUME_STYLES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"style must be one of {list(RESUME_STYLES)}",
        )
    if style in RESUME_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    clean_role = _clean_prompt(role)[:120]
    clean_exp = " ".join((experience or "").split()).strip()[:1500]
    if not clean_exp:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="experience must not be empty — tell it what you have done",
        )
    require_budget(db, user, "text")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style} resume draft for someone applying as a {clean_role}. "
        f"Their experience, in their own words: \"{clean_exp}\". "
        "Reply in exactly this shape: first line a headline for the role, then "
        "'Summary:' with 2-3 sentences, then 'Experience:' with 5 achievement "
        "bullets each starting with '- ' and leading with a strong action verb, "
        "then 'Skills:' with one line of comma-separated skills. Only use facts "
        "from their experience — never invent employers, dates, or numbers they "
        "did not give. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    row = m.AiCreation(
        user_id=user.id,
        kind="resume",
        title=(title_line or f"{clean_role.title()} resume")[:200],
        prompt=clean_role,
        provider=provider,
        license=TEXT_LICENSE,
        text_content=text,
        meta={"role": clean_role, "style": style, "model": model},
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


# ---------------- outfit / translate / brand kit / daily idea (build 11)
def generate_outfit(
    db: Session,
    user: m.User,
    *,
    prompt: str,
    style: str | None = None,
) -> m.AiCreation:
    """Outfit maker: portrait outfit design on a mannequin."""
    return generate_image(db, user, kind="outfit", prompt=prompt, style=style)


def generate_translation(
    db: Session,
    user: m.User,
    *,
    text: str,
    target_language: str = "spanish",
    tone: str = "natural",
    source_language: str = "auto",
) -> m.AiCreation:
    """Translator: real-model translation + pronunciation + notes."""
    maker = maker_or_422("translate")
    plans.require_feature(db, user, maker["feature"])
    lang = (target_language or "").strip().lower()
    if lang not in TRANSLATE_LANGUAGES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"target_language must be one of {sorted(TRANSLATE_LANGUAGES)}",
        )
    if tone not in TRANSLATE_TONES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"tone must be one of {list(TRANSLATE_TONES)}",
        )
    if tone in TRANSLATE_CREATOR_TONES:
        plans.require_feature(db, user, "makers_full")
    clean = " ".join((text or "").split()).strip()[:1000]
    if not clean:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="text must not be empty",
        )
    source = (source_language or "auto").strip().lower()
    if source != "auto" and source not in TRANSLATE_LANGUAGES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"source_language must be 'auto' or one of {sorted(TRANSLATE_LANGUAGES)}",
        )
    require_budget(db, user, "text")
    label = TRANSLATE_LANGUAGES[lang]
    source_clause = (
        "Detect the source language yourself."
        if source == "auto"
        else f"The source language is {TRANSLATE_LANGUAGES[source]}."
    )
    tone_clause = {
        "natural": "Use natural, everyday wording a native speaker would use.",
        "formal": "Use formal, polite wording suitable for business or officials.",
        "casual": "Use casual, friendly wording, like texting a friend.",
        "poetic": "Use poetic, beautiful wording while keeping the meaning true.",
        "slang": "Use current casual slang a native speaker would actually say, while keeping the meaning true.",
    }[tone]
    result, provider, model = _generate_text(
        db, user,
        f"Translate this text into {label}. {source_clause} {tone_clause} "
        f"Text: \"{clean}\". Reply in exactly this shape: first line "
        "'Translation:' followed by the translation, then a line "
        "'Pronunciation:' with a simple sound-it-out guide in Latin letters, "
        "then a line 'Notes:' with one short sentence about word choice or "
        "cultural nuance. No extra commentary.",
    )
    parsed: dict[str, str] = {}
    for line in result.splitlines():
        for key in ("Translation", "Pronunciation", "Notes"):
            if line.strip().lower().startswith(f"{key.lower()}:"):
                parsed[key.lower()] = line.split(":", 1)[1].strip()
    row = m.AiCreation(
        user_id=user.id,
        kind="translate",
        title=f"{label} translation — {clean[:60]}"[:200],
        prompt=clean,
        provider=provider,
        license=TEXT_LICENSE,
        text_content=result,
        meta={
            "target_language": lang, "target_label": label,
            "source_language": source, "tone": tone, "model": model,
            "translation": parsed.get("translation", ""),
            "pronunciation": parsed.get("pronunciation", ""),
            "notes": parsed.get("notes", ""),
        },
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def _brand_meta(row: m.AiCreation, brand_name: str, tagline: str,
                source_creation_id: str | None) -> dict:
    palette = _launcher_palette(row.image_bytes or b"")
    return {
        **(row.meta or {}),
        "brand": {
            "name": brand_name,
            "tagline": tagline,
            "palette": palette,
            "source_creation_id": source_creation_id,
            "files": [
                "logo.jpg", "avatar-512.png", "banner-1500x500.jpg",
                "favicon-64.png", "favicon-32.png", "palette.json",
                "brand-guidelines.txt", "README.txt",
            ],
            "note": ("Logo art is the real AI generation; avatar, banner and "
                     "favicons are derived from it, and the palette is pulled "
                     "from the art, so the whole kit matches."),
        },
    }


def generate_brand_kit(
    db: Session,
    user: m.User,
    *,
    prompt: str = "",
    style: str | None = None,
    brand_name: str = "",
    tagline: str = "",
    source_creation_id: str | None = None,
) -> m.AiCreation:
    """Brand kit maker: logo art -> exportable brand ZIP.

    Either generates fresh logo art (one image-cap generation) or
    builds the kit from one of the user's own logo/sticker
    creations (no new generation, so no cap consumed — cross-user
    ids are 404 via :func:`own_creation`)."""
    maker = maker_or_422("brand_kit")
    plans.require_feature(db, user, maker["feature"])
    name_clean = " ".join((brand_name or "").split()).strip()[:80]
    tagline_clean = " ".join((tagline or "").split()).strip()[:140]
    if source_creation_id:
        source = own_creation(db, user, source_creation_id)
        if source.kind not in ("logo", "sticker") or not source.image_bytes:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="source_creation_id must be one of your own logo or sticker creations",
            )
        row = m.AiCreation(
            user_id=user.id,
            kind="brand_kit",
            title=(name_clean or source.title or "Brand kit")[:200],
            prompt=source.prompt,
            style=source.style,
            aspect=source.aspect,
            width=source.width,
            height=source.height,
            provider=source.provider,
            provider_url=source.provider_url,
            license=source.license,
            content_type=source.content_type,
            image_bytes=source.image_bytes,
            meta={},
        )
        db.add(row)
        db.commit()
        db.refresh(row)
        row.meta = _brand_meta(row, name_clean, tagline_clean, str(source.id))
        db.commit()
        db.refresh(row)
        return row
    clean = _clean_prompt(prompt)
    row = generate_image(
        db, user, kind="brand_kit", prompt=clean, style=style,
        title=(name_clean or clean)[:200],
    )
    row.meta = _brand_meta(row, name_clean, tagline_clean, None)
    db.commit()
    db.refresh(row)
    return row


def build_brand_kit_zip(row: m.AiCreation) -> bytes:
    """Assemble the downloadable brand kit ZIP for a brand_kit row."""
    import json as _json
    import zipfile

    brand = (row.meta or {}).get("brand") or {}
    palette = brand.get("palette") or _launcher_palette(row.image_bytes or b"")
    name = brand.get("name") or row.title or "Your brand"
    tagline = brand.get("tagline") or ""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("logo.jpg", row.image_bytes or b"")
        try:
            from PIL import Image

            img = Image.open(io.BytesIO(row.image_bytes or b"")).convert("RGB")
            w, h = img.size
            side = min(w, h)
            square = img.crop(((w - side) // 2, (h - side) // 2,
                               (w + side) // 2, (h + side) // 2))
            for fname, size in (("avatar-512.png", 512),
                                ("favicon-64.png", 64),
                                ("favicon-32.png", 32)):
                ibuf = io.BytesIO()
                square.resize((size, size)).save(ibuf, format="PNG")
                zf.writestr(fname, ibuf.getvalue())
            # Banner: logo art centered on a palette-colored canvas.
            bg = palette[-1] if len(palette) > 3 else "#0a0a18"
            banner = Image.new("RGB", (1500, 500), bg)
            art = square.resize((500, 500))
            banner.paste(art, (500, 0))
            bbuf = io.BytesIO()
            banner.save(bbuf, format="JPEG", quality=90)
            zf.writestr("banner-1500x500.jpg", bbuf.getvalue())
        except Exception:  # noqa: BLE001 - kit still ships logo+palette+guidelines
            pass
        zf.writestr("palette.json", _json.dumps({
            "brand": name, "tagline": tagline, "palette": palette,
            "primary": palette[0] if palette else None,
            "accent": palette[1] if len(palette) > 1 else None,
            "background": palette[-1] if len(palette) > 3 else None,
        }, indent=2))
        palette_lines = "\n".join(f"  {hexcode}" for hexcode in palette)
        zf.writestr("brand-guidelines.txt", (
            f"{name} — Brand Guidelines\n"
            f"{'=' * (len(name) + 19)}\n\n"
            f"Tagline: {tagline or '(add your tagline)'}\n\n"
            "Logo: logo.jpg (primary), avatar-512.png (social profiles),\n"
            "banner-1500x500.jpg (channel/profile banner), favicon-64.png\n"
            "and favicon-32.png (website icons).\n\n"
            f"Brand colors (pulled from your logo art):\n{palette_lines}\n\n"
            "Use the first color as your primary, the second as your accent,\n"
            "and the darkest as your background so everything matches the logo.\n"
            "Keep clear space around the logo equal to the height of its\n"
            "smallest detail, and do not stretch or recolor it.\n"
        ))
        zf.writestr("README.txt", (
            "Magic of AI — Brand Kit\n"
            "=======================\n\n"
            "logo.jpg             Your logo art.\n"
            "avatar-512.png       Profile picture for social accounts.\n"
            "banner-1500x500.jpg  Banner for channels and profiles.\n"
            "favicon-*.png        Website icons.\n"
            "palette.json         Your brand colors as hex codes.\n"
            "brand-guidelines.txt How to use it all consistently.\n\n"
            "Honest note: the logo is a real AI generation (free tier, max\n"
            "768px long side, small provider logo may appear). The avatar,\n"
            "banner and favicons are derived from that art and the palette\n"
            "is pulled from it, so the whole kit matches.\n"
        ))
    return buf.getvalue()


def daily_idea(db: Session, user: m.User, *, focus: str = "") -> tuple[m.AiCreation, bool]:
    """Daily AI Idea: one real idea per user per UTC day.

    Returns (row, cached). Open to every tier including free — the
    1/day cache is the cap, so it never touches the maker text
    pool. A second call the same day returns today's saved idea
    instead of generating (or faking) a new one."""
    maker = maker_or_422("daily_idea")
    plans.require_feature(db, user, maker["feature"])
    existing = (
        db.query(m.AiCreation)
        .filter(
            m.AiCreation.user_id == user.id,
            m.AiCreation.kind == "daily_idea",
            m.AiCreation.created_at >= _day_start(),
        )
        .order_by(m.AiCreation.created_at.desc())
        .first()
    )
    if existing is not None:
        return existing, True
    theme = DAILY_IDEA_THEMES[_utcnow().weekday()]
    focus_clean = " ".join((focus or "").split()).strip()[:200]
    focus_clause = f" Tailor it to this focus: {focus_clean}." if focus_clean else ""
    text, provider, model = _generate_text(
        db, user,
        f"Give one fresh, doable idea for today about {theme}.{focus_clause} "
        "Reply in exactly this shape: first line a short catchy title, then "
        "a line 'Idea:' with 2-3 sentences, then a line 'Why it works:' with "
        "one sentence, then 'First 3 steps:' with three numbered steps, then "
        "a line 'Make it with:' naming one Magic of AI maker or studio that "
        "helps (for example Logo Maker, Story Studio, Wallpaper Maker). "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    row = m.AiCreation(
        user_id=user.id,
        kind="daily_idea",
        title=(title_line or "Today's idea")[:200],
        prompt=focus_clean or theme,
        provider=provider,
        license=TEXT_LICENSE,
        text_content=text,
        meta={
            "date": _utcnow().date().isoformat(),
            "theme": theme,
            "focus": focus_clean,
            "model": model,
        },
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row, False



# ------------- dream / presentation / social calendar / comic (build 12)
def _text_creation(db, user, *, kind, title, prompt, text, provider, meta):
    row = m.AiCreation(
        user_id=user.id, kind=kind, title=title[:200], prompt=prompt,
        provider=provider, license=TEXT_LICENSE, text_content=text, meta=meta,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    try:
        from core import activity_learning
        activity_learning.record_activity(
            db, user, surface="makers", action=kind,
            capability="text", provider=provider, ok=True,
            preferences={"kind": kind})
    except Exception:
        pass
    return row


def generate_dream_journal(db, user, *, dream, lens="gentle", mood="strange"):
    """Dream Journal Interpreter: symbols + meaning + journal prompt.

    Reflection for journaling — the prompt and meta label it as such,
    never as medical or psychological advice."""
    maker = maker_or_422("dream_journal")
    plans.require_feature(db, user, maker["feature"])
    if lens not in DREAM_LENSES:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"lens must be one of {list(DREAM_LENSES)}")
    if mood not in DREAM_MOODS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"mood must be one of {list(DREAM_MOODS)}")
    if lens in DREAM_CREATOR_LENSES:
        plans.require_feature(db, user, "makers_full")
    clean = " ".join((dream or "").split()).strip()[:1500]
    if len(clean) < 10:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail="Tell the dream in a little more detail (at least a sentence).")
    require_budget(db, user, "text")
    lens_clause = {
        "gentle": "Use a warm, gentle, encouraging tone.",
        "symbolic": "Focus on what each symbol commonly represents in dream lore.",
        "practical": "Focus on practical links to everyday life and small next steps.",
        "deep": "Go deep: layered symbols, possible inner conflicts, and growth edges, still kindly.",
    }[lens]
    text, provider, model = _generate_text(
        db, user,
        f"Interpret this dream for a dream journal. The dreamer felt {mood}. "
        f"{lens_clause} Dream: \"{clean}\". Reply in exactly this shape: first "
        "line a short title for the dream, then 'What happened:' with a 1-2 "
        "sentence retelling, then 'Key symbols:' with 3-5 bullet lines "
        "'- symbol: what it may represent', then 'What it may point to:' with "
        "2-3 sentences, then 'Journal prompt:' with one reflective question, "
        "then 'One small step:' with one gentle action for today. This is "
        "reflection for journaling, not medical or psychological advice — "
        "do not diagnose. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="dream_journal",
        title=title_line or f"Dream — {clean[:60]}", prompt=clean, text=text,
        provider=provider,
        meta={"lens": lens, "mood": mood, "model": model,
              "note": "Reflection for journaling — not medical or psychological advice."},
    )


def generate_presentation(db, user, *, topic, audience="general", slides=6, notes=""):
    """Presentation Maker: slide-by-slide deck + speaker notes."""
    maker = maker_or_422("presentation")
    plans.require_feature(db, user, maker["feature"])
    if audience not in PRESENTATION_AUDIENCES:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"audience must be one of {list(PRESENTATION_AUDIENCES)}")
    if audience in PRESENTATION_CREATOR_AUDIENCES:
        plans.require_feature(db, user, "makers_full")
    slides = int(slides)
    if slides < 3 or slides > PRESENTATION_MAX_SLIDES:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"slides must be between 3 and {PRESENTATION_MAX_SLIDES}")
    if slides > PRESENTATION_STARTER_MAX_SLIDES:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(topic)
    notes_clean = " ".join((notes or "").split()).strip()[:500]
    require_budget(db, user, "text")
    notes_clause = f" Include these points: {notes_clean}." if notes_clean else ""
    text, provider, model = _generate_text(
        db, user,
        f"Create a {slides}-slide presentation about \"{clean}\" for a "
        f"{audience} audience.{notes_clause} Reply in exactly this shape: "
        "first line the presentation title, then for each slide a block: "
        "'Slide N: <slide title>' then 'On slide:' with 3 short bullet "
        "lines starting '- ', then 'Say:' with 2-3 sentences of speaker "
        "notes, then 'Visual:' with one image or chart idea. Slide 1 is "
        "the title slide, the last slide is a closing call to action. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    slide_count = sum(1 for ln in text.splitlines()
                      if ln.strip().lower().startswith("slide "))
    return _text_creation(
        db, user, kind="presentation",
        title=title_line or clean, prompt=clean, text=text, provider=provider,
        meta={"audience": audience, "slides_requested": slides,
              "slides_found": slide_count, "notes": notes_clean, "model": model},
    )


def generate_social_calendar(db, user, *, topic, platform="instagram",
                             goal="grow", days=7):
    """Social Calendar Maker: draft content calendar (scheduler prep).

    Drafts only — this maker never publishes anything externally;
    the user copies a draft and posts it themselves."""
    maker = maker_or_422("social_calendar")
    plans.require_feature(db, user, maker["feature"])
    if platform not in SOCIAL_PLATFORMS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"platform must be one of {list(SOCIAL_PLATFORMS)}")
    if goal not in SOCIAL_GOALS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"goal must be one of {list(SOCIAL_GOALS)}")
    days = int(days)
    if days < 1 or days > SOCIAL_MAX_DAYS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"days must be between 1 and {SOCIAL_MAX_DAYS}")
    if days > SOCIAL_STARTER_MAX_DAYS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(topic)
    require_budget(db, user, "text")
    text, provider, model = _generate_text(
        db, user,
        f"Create a {days}-day draft content calendar for {platform} about "
        f"\"{clean}\", with the goal to {goal}. Reply in exactly this shape: "
        "first line a short calendar title, then for each day a block: "
        "'Day N:' then 'Post:' with the ready-to-post draft text, then "
        "'Hashtags:' with 5-8 hashtags, then 'Best time:' with a suggested "
        "posting time, then 'Image idea:' with one visual idea (a Magic of "
        "AI maker could make it). Vary the angles day to day. These are "
        "drafts for the user to review and post themselves. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    day_count = sum(1 for ln in text.splitlines()
                    if ln.strip().lower().startswith("day "))
    return _text_creation(
        db, user, kind="social_calendar",
        title=title_line or f"{platform} calendar — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"platform": platform, "goal": goal, "days_requested": days,
              "days_found": day_count, "model": model,
              "status": "draft", "publishing": "manual",
              "note": "Drafts only — nothing was published. Review, copy, and post it yourself."},
    )


def generate_comic_page(db, user, *, prompt, style=None):
    """Comic Page Maker: story scene -> one 4-panel comic page."""
    return generate_image(db, user, kind="comic_page", prompt=prompt, style=style)


# ------------- meal / travel / gift / bedtime (build 13)
def _day_count(text: str) -> int:
    return sum(1 for ln in text.splitlines()
               if ln.strip().lower().startswith("day "))


def generate_meal_planner(db, user, *, preferences, days=3, diet="none",
                          people=2):
    """Meal Planner: day-by-day meals + combined grocery list.

    General planning help — meta labels it as not medical or
    nutrition advice."""
    maker = maker_or_422("meal_planner")
    plans.require_feature(db, user, maker["feature"])
    if diet not in RECIPE_DIETS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"diet must be one of {list(RECIPE_DIETS)}")
    if diet in RECIPE_CREATOR_DIETS:
        plans.require_feature(db, user, "makers_full")
    days = int(days)
    if days < 1 or days > MEAL_MAX_DAYS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"days must be between 1 and {MEAL_MAX_DAYS}")
    if days > MEAL_STARTER_MAX_DAYS:
        plans.require_feature(db, user, "makers_full")
    people = int(people)
    if people < 1 or people > 12:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail="people must be between 1 and 12")
    clean = _clean_prompt(preferences)
    require_budget(db, user, "text")
    diet_clause = "" if diet == "none" else f" Every meal is {diet.replace('_', '-')}."
    text, provider, model = _generate_text(
        db, user,
        f"Create a {days}-day meal plan for {people} people based on: "
        f"\"{clean}\".{diet_clause} Reply in exactly this shape: first line "
        "a short plan title, then for each day a block: 'Day N:' then "
        "'Breakfast:' with the meal and one line on how to make it, then "
        "'Lunch:', 'Dinner:', and 'Snack:' the same way, then after all "
        "days a 'Grocery list:' section with bullet lines '- item' "
        "combining everything needed (reuse ingredients across days to "
        "keep it affordable), then 'Prep tip:' with one time-saving tip. "
        "Simple home cooking, common ingredients. This is general meal "
        "planning help, not medical or nutrition advice — make no health "
        "claims. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="meal_planner",
        title=title_line or f"Meal plan — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"days_requested": days, "days_found": _day_count(text),
              "diet": diet, "people": people, "model": model,
              "note": "General meal planning help — not medical or nutrition advice."},
    )


def generate_travel_plan(db, user, *, destination, days=3,
                         pace="balanced", interests=""):
    """Travel Itinerary Maker: day-by-day trip ideas.

    Ideas to verify — no live prices, hours, or availability are
    checked and nothing is booked; meta says so honestly."""
    maker = maker_or_422("travel_plan")
    plans.require_feature(db, user, maker["feature"])
    if pace not in TRAVEL_PACES:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"pace must be one of {list(TRAVEL_PACES)}")
    if pace in TRAVEL_CREATOR_PACES:
        plans.require_feature(db, user, "makers_full")
    days = int(days)
    if days < 1 or days > TRAVEL_MAX_DAYS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"days must be between 1 and {TRAVEL_MAX_DAYS}")
    if days > TRAVEL_STARTER_MAX_DAYS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(destination)
    interests_clean = " ".join((interests or "").split()).strip()[:300]
    require_budget(db, user, "text")
    interests_clause = f" The traveler loves: {interests_clean}." if interests_clean else ""
    text, provider, model = _generate_text(
        db, user,
        f"Create a {days}-day travel itinerary for \"{clean}\" at a "
        f"{pace} pace.{interests_clause} Reply in exactly this shape: "
        "first line a short trip title, then for each day a block: "
        "'Day N:' then 'Morning:', 'Afternoon:', and 'Evening:' each "
        "with what to do and why, then 'Eat:' with one food idea for "
        "that day, then after all days a 'Packing checklist:' section "
        "with bullet lines '- item', then 'Money-saving tip:' with one "
        "tip. Do not invent exact prices, opening hours, or ticket "
        "availability — keep those general. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="travel_plan",
        title=title_line or f"Trip to {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"destination": clean, "days_requested": days,
              "days_found": _day_count(text), "pace": pace,
              "interests": interests_clean, "model": model,
              "status": "ideas", "booking": "none",
              "note": "Trip ideas to verify — prices, hours, and availability were not checked live and nothing was booked."},
    )


def generate_gift_ideas(db, user, *, recipient, occasion="birthday",
                        budget="under_25"):
    """Gift Idea Maker: ranked ideas + a card line.

    Ideas only — nothing is bought or ordered; meta says so."""
    maker = maker_or_422("gift_ideas")
    plans.require_feature(db, user, maker["feature"])
    if occasion not in GIFT_OCCASIONS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"occasion must be one of {list(GIFT_OCCASIONS)}")
    if budget not in GIFT_BUDGETS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"budget must be one of {list(GIFT_BUDGETS)}")
    if budget in GIFT_CREATOR_BUDGETS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(recipient)
    require_budget(db, user, "text")
    text, provider, model = _generate_text(
        db, user,
        f"Suggest gift ideas for: \"{clean}\". Occasion: "
        f"{occasion.replace('_', ' ')}. Budget: {GIFT_BUDGET_LABELS[budget]}. "
        "Reply in exactly this shape: first line a short title, then "
        "8 numbered ideas '1. <gift> — why it fits, rough price band', "
        "mixing practical, fun, and heartfelt picks (include one "
        "experience and one handmade idea), then 'Card message:' with "
        "one warm line to write in the card. No brand-name shopping "
        "links, no exact store prices. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    ideas_found = sum(
        1 for ln in text.splitlines()
        if re.match(r"^\s*\d+[.)]\s", ln))
    return _text_creation(
        db, user, kind="gift_ideas",
        title=title_line or f"Gift ideas — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"occasion": occasion, "budget": budget,
              "ideas_found": ideas_found, "model": model,
              "status": "ideas", "ordering": "none",
              "note": "Gift ideas only — nothing was bought or ordered."},
    )


def generate_bedtime_story(db, user, *, hero, age_group="kids",
                           mood="cozy", length="medium"):
    """Bedtime Story Maker: gentle read-aloud story, calming end.

    Text only — no audio is generated or faked here; the Voice /
    Ringtone makers cover spoken audio."""
    maker = maker_or_422("bedtime_story")
    plans.require_feature(db, user, maker["feature"])
    if age_group not in BEDTIME_AGE_GROUPS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"age_group must be one of {list(BEDTIME_AGE_GROUPS)}")
    if mood not in BEDTIME_MOODS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"mood must be one of {list(BEDTIME_MOODS)}")
    if length not in BEDTIME_LENGTHS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"length must be one of {list(BEDTIME_LENGTHS)}")
    if length in BEDTIME_CREATOR_LENGTHS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(hero)
    require_budget(db, user, "text")
    words = {"short": "about 250", "medium": "about 500", "long": "about 900"}[length]
    audience = {
        "toddler": "a toddler (very simple words, lots of repetition)",
        "kids": "a young child (simple, warm language)",
        "older_kids": "an older child (richer words, a little more adventure)",
    }[age_group]
    text, provider, model = _generate_text(
        db, user,
        f"Write a {mood} bedtime story ({words} words) for {audience} "
        f"about: \"{clean}\". Reply in exactly this shape: first line "
        "the story title, then the story in short read-aloud paragraphs "
        "with a gentle beginning, a small cozy adventure, and a calming "
        "wind-down ending where everyone gets sleepy and safe, then a "
        "final line 'Goodnight:' with one soothing goodnight sentence. "
        "Nothing scary, no cliffhangers. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="bedtime_story",
        title=title_line or f"Bedtime story — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"age_group": age_group, "mood": mood, "length": length,
              "word_count": len(text.split()), "model": model,
              "audio": "none",
              "note": "Read-aloud text story — no audio was generated; use the Voice or Ringtone makers for spoken audio."},
    )


# ------------- affirmation / joke / cosmic / poster / album (build 14)
def _numbered_count(text: str) -> int:
    return sum(1 for ln in text.splitlines()
               if re.match(r"^\s*\d+[.)]\s", ln))


def _numbered_count_before(text: str, markers: tuple[str, ...]) -> int:
    """Numbered items before an answer section (quiz/riddle meta).

    Answers are numbered too, so counting the whole text would
    double-report; stop at the 'Answer key:' / 'Answers:' line."""
    count = 0
    for ln in text.splitlines():
        if any(ln.strip().strip("#* ").lower().startswith(mk) for mk in markers):
            break
        if re.match(r"^\s*\d+[.)]\s", ln):
            count += 1
    return count


def generate_affirmation(db, user, *, focus, theme="confidence", count=7):
    """Affirmation Maker: numbered affirmations + daily practice.

    Motivational only — meta labels it as not medical or therapy
    advice."""
    maker = maker_or_422("affirmation")
    plans.require_feature(db, user, maker["feature"])
    if theme not in AFFIRMATION_THEMES:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"theme must be one of {list(AFFIRMATION_THEMES)}")
    count = int(count)
    if count < 1 or count > AFFIRMATION_MAX:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"count must be between 1 and {AFFIRMATION_MAX}")
    if count > AFFIRMATION_STARTER_MAX:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(focus)
    require_budget(db, user, "text")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {theme.replace('_', ' ')} affirmations for someone "
        f"focused on: \"{clean}\". Reply in exactly this shape: first line "
        "a short title, then the affirmations as numbered lines "
        "'1. I ...' in first person, present tense, warm and believable "
        "(no toxic positivity, no medical or therapy claims), then "
        "'Daily practice:' with one simple way to use them each morning. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="affirmation",
        title=title_line or f"Affirmations — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"theme": theme, "count_requested": count,
              "count_found": _numbered_count(text), "model": model,
              "note": "Motivational affirmations — not medical or therapy advice."},
    )


def generate_joke(db, user, *, topic, style="dad", count=5):
    """Joke Maker: clean, family-friendly jokes on a topic.

    Every style stays clean; gentle_roast is kind teasing only."""
    maker = maker_or_422("joke")
    plans.require_feature(db, user, maker["feature"])
    if style not in JOKE_STYLES:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"style must be one of {list(JOKE_STYLES)}")
    if style in JOKE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = int(count)
    if count < 1 or count > JOKE_MAX:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"count must be between 1 and {JOKE_MAX}")
    if count > JOKE_STARTER_MAX:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(topic)
    require_budget(db, user, "text")
    style_clause = {
        "dad": "classic dad jokes with groan-worthy puns",
        "clean": "clean one-liner and setup-punchline jokes",
        "knock_knock": "knock-knock jokes ('Knock knock. Who's there? ...')",
        "puns": "pun-heavy jokes where the punchline is a wordplay twist",
        "gentle_roast": "gentle, kind roast jokes that tease without ever being mean",
    }[style]
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {style_clause} about: \"{clean}\". Reply in "
        "exactly this shape: first line a short title, then the jokes "
        "as numbered lines '1. <setup> — <punchline>' (knock-knock "
        "jokes may span two lines), then 'Best one to tell first:' "
        "naming the strongest joke by number. Keep every joke clean "
        "and family-friendly, nothing crude or mean. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="joke",
        title=title_line or f"Jokes — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"style": style, "count_requested": count,
              "count_found": _numbered_count(text), "model": model,
              "family_friendly": True,
              "note": "Clean, family-friendly jokes — gentle roasts stay kind."},
    )


def generate_cosmic_reading(db, user, *, sign="leo", focus="general",
                            timeframe="today", question=""):
    """Cosmic Reading Maker: Galaxy horoscope-style reading.

    Entertainment only — the prompt and meta label it as such;
    never a prediction and never advice for real decisions."""
    maker = maker_or_422("cosmic_reading")
    plans.require_feature(db, user, maker["feature"])
    sign_key = (sign or "").strip().lower()
    if sign_key not in COSMIC_SIGNS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"sign must be one of {list(COSMIC_SIGNS)}")
    if focus not in COSMIC_FOCUSES:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"focus must be one of {list(COSMIC_FOCUSES)}")
    if timeframe not in COSMIC_TIMEFRAMES:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"timeframe must be one of {list(COSMIC_TIMEFRAMES)}")
    if timeframe in COSMIC_CREATOR_TIMEFRAMES:
        plans.require_feature(db, user, "makers_full")
    question_clean = " ".join((question or "").split()).strip()[:300]
    require_budget(db, user, "text")
    when = {"today": "today", "this_week": "this week",
            "this_month": "this month"}[timeframe]
    question_clause = (
        f" They are wondering about: \"{question_clean}\"." if question_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a fun Galaxy horoscope-style cosmic reading for "
        f"{sign_key.title()} for {when}, focused on "
        f"{focus.replace('_', ' ')}.{question_clause} Reply in exactly "
        "this shape: first line a short title, then 'Cosmic weather:' "
        "with 2-3 sentences of starry mood, then 'Lucky star:' with a "
        "lucky color, number, and small joyful action, then "
        "'Galaxy guidance:' with 2-3 encouraging sentences, then "
        "'Mantra:' with one short line to carry. Keep it playful and "
        "encouraging entertainment — make no real predictions and give "
        "no medical, money, or life-decision advice. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="cosmic_reading",
        title=title_line or f"{sign_key.title()} cosmic reading — {when}",
        prompt=question_clean or f"{sign_key} {focus} {timeframe}",
        text=text, provider=provider,
        meta={"sign": sign_key, "focus": focus, "timeframe": timeframe,
              "question": question_clean, "model": model,
              "status": "entertainment", "entertainment_only": True,
              "note": "Entertainment only — a playful cosmic reading, not a prediction and not advice for real decisions."},
    )


def generate_movie_poster(db, user, *, prompt, style=None,
                          title_text="", tagline=""):
    """Movie Poster Maker: portrait poster + title/tagline baked in."""
    title_clean = " ".join((title_text or "").split()).strip()[:80]
    tagline_clean = " ".join((tagline or "").split()).strip()[:80]
    row = generate_image(
        db, user, kind="movie_poster", prompt=prompt, style=style,
        title=(title_clean or prompt)[:200],
        meta={"title_text": title_clean, "tagline": tagline_clean},
    )
    baked_bytes, baked = bake_book_cover_text(
        row.image_bytes or b"", title_clean or prompt, tagline_clean)
    if baked:
        row.image_bytes = baked_bytes
        row.content_type = "image/jpeg"
    row.meta = {**(row.meta or {}), "text_baked": baked}
    db.commit()
    db.refresh(row)
    return row


def generate_album_cover(db, user, *, prompt, style=None,
                         title_text="", artist=""):
    """Album Cover Maker: square album art + artist/title baked in."""
    title_clean = " ".join((title_text or "").split()).strip()[:80]
    artist_clean = " ".join((artist or "").split()).strip()[:60]
    row = generate_image(
        db, user, kind="album_cover", prompt=prompt, style=style,
        title=(title_clean or artist_clean or prompt)[:200],
        meta={"title_text": title_clean, "artist": artist_clean},
    )
    # Artist on top, album title at the bottom (classic cover layout);
    # fall back to whichever single line the user gave.
    top = artist_clean or title_clean or prompt
    bottom = title_clean if artist_clean else ""
    baked_bytes, baked = bake_book_cover_text(
        row.image_bytes or b"", top, bottom)
    if baked:
        row.image_bytes = baked_bytes
        row.content_type = "image/jpeg"
    row.meta = {**(row.meta or {}), "text_baked": baked}
    db.commit()
    db.refresh(row)
    return row


# ------------- quiz / riddle / speech / product / voice lines (build 15)
def generate_quiz_trivia(db, user, *, topic, difficulty="medium",
                         format="multiple_choice", count=5):
    """Quiz + Trivia Maker: game-night questions + answer key.

    Party trivia, distinct from the Learning Studio study quiz.
    Meta honestly says to verify answers before a real game."""
    maker = maker_or_422("quiz_trivia")
    plans.require_feature(db, user, maker["feature"])
    if difficulty not in QUIZ_DIFFICULTIES:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"difficulty must be one of {list(QUIZ_DIFFICULTIES)}")
    if difficulty in QUIZ_CREATOR_DIFFICULTIES:
        plans.require_feature(db, user, "makers_full")
    if format not in QUIZ_FORMATS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"format must be one of {list(QUIZ_FORMATS)}")
    if format in QUIZ_CREATOR_FORMATS:
        plans.require_feature(db, user, "makers_full")
    count = int(count)
    if count < 1 or count > QUIZ_MAX:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"count must be between 1 and {QUIZ_MAX}")
    if count > QUIZ_STARTER_MAX:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(topic)
    require_budget(db, user, "text")
    format_clause = {
        "multiple_choice": "multiple-choice questions, each with options A, B, C, D on their own lines",
        "true_false": "true-or-false statements",
        "mixed": "a mix of multiple-choice (options A, B, C, D) and true-or-false questions",
    }[format]
    text, provider, model = _generate_text(
        db, user,
        f"Write a {difficulty} trivia quiz with {count} {format_clause} "
        f"about: \"{clean}\". Reply in exactly this shape: first line a "
        "short title, then the questions as numbered lines '1. ...' "
        "(options indented under their question), then 'Answer key:' "
        "with the correct answer for every question by number, then "
        "'Host tip:' with one fun way to run the round. Only ask "
        "questions with one clearly correct answer you are confident "
        "about. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="quiz_trivia",
        title=title_line or f"Trivia — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"difficulty": difficulty, "format": format,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("answer key",)),
              "model": model,
              "note": "Game-night trivia with an answer key — double-check answers before a scored game."},
    )


def generate_riddle(db, user, *, topic, style="classic", count=5):
    """Riddle Maker: riddles up front, answers kept at the end."""
    maker = maker_or_422("riddle")
    plans.require_feature(db, user, maker["feature"])
    if style not in RIDDLE_STYLES:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"style must be one of {list(RIDDLE_STYLES)}")
    if style in RIDDLE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = int(count)
    if count < 1 or count > RIDDLE_MAX:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"count must be between 1 and {RIDDLE_MAX}")
    if count > RIDDLE_STARTER_MAX:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(topic)
    require_budget(db, user, "text")
    style_clause = {
        "classic": "classic riddles with a clever twist",
        "rhyme": "rhyming riddles, two to four lines each",
        "what_am_i": "'What am I?' riddles written in first person",
        "logic": "logic riddles that need step-by-step reasoning",
    }[style]
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {style_clause} about: \"{clean}\". Reply in "
        "exactly this shape: first line a short title, then the "
        "riddles as numbered lines '1. ...' with NO answers mixed in, "
        "then 'Answers:' with each answer by number and one short "
        "line explaining why it fits. Keep them clean and fair — "
        "every riddle must be solvable from its clues. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="riddle",
        title=title_line or f"Riddles — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"style": style, "count_requested": count,
              "count_found": _numbered_count_before(text, ("answers",)),
              "model": model,
              "note": "Answers are at the end — ask the riddles out loud first."},
    )


def generate_speech(db, user, *, subject, occasion="birthday",
                    tone="heartfelt", length="medium", details=""):
    """Speech + Toast Writer: a ready-to-read draft speech.

    A draft to personalize with real memories — meta says so;
    nothing is sent or published anywhere."""
    maker = maker_or_422("speech_writer")
    plans.require_feature(db, user, maker["feature"])
    if occasion not in SPEECH_OCCASIONS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"occasion must be one of {list(SPEECH_OCCASIONS)}")
    if occasion in SPEECH_CREATOR_OCCASIONS:
        plans.require_feature(db, user, "makers_full")
    if tone not in SPEECH_TONES:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"tone must be one of {list(SPEECH_TONES)}")
    if length not in SPEECH_LENGTHS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"length must be one of {list(SPEECH_LENGTHS)}")
    if length in SPEECH_CREATOR_LENGTHS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(subject)
    details_clean = " ".join((details or "").split()).strip()[:500]
    require_budget(db, user, "text")
    words = {"short": "about 150", "medium": "about 300",
             "long": "about 600"}[length]
    details_clause = (
        f" Weave in these details: \"{details_clean}\"." if details_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {tone} {occasion.replace('_', ' ')} speech "
        f"({words} words) for: \"{clean}\".{details_clause} Reply in "
        "exactly this shape: first line a short title, then the "
        "speech in spoken paragraphs with a warm opening hook, a "
        "middle that celebrates the person or moment, and a closing "
        "line everyone can raise a glass or cheer to, then "
        "'Delivery tip:' with one short tip for saying it out loud. "
        "Write it in first person, ready to read. Do not invent "
        "specific facts, names, or dates that were not given — use "
        "warm general lines where details are missing. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="speech_writer",
        title=title_line or f"Speech — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"occasion": occasion, "tone": tone, "length": length,
              "details": details_clean, "word_count": len(text.split()),
              "model": model,
              "note": "A draft speech — make it yours with your own memories before you deliver it."},
    )


def generate_product_description(db, user, *, product, platform="general",
                                 tone="friendly", audience="",
                                 features=""):
    """Product Description Maker: draft listing copy.

    Draft only — nothing is published, listed, or sold; meta
    says to review every claim before posting."""
    maker = maker_or_422("product_description")
    plans.require_feature(db, user, maker["feature"])
    if platform not in PRODUCT_PLATFORMS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"platform must be one of {list(PRODUCT_PLATFORMS)}")
    if platform in PRODUCT_CREATOR_PLATFORMS:
        plans.require_feature(db, user, "makers_full")
    if tone not in PRODUCT_TONES:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"tone must be one of {list(PRODUCT_TONES)}")
    clean = _clean_prompt(product)
    audience_clean = " ".join((audience or "").split()).strip()[:200]
    features_clean = " ".join((features or "").split()).strip()[:500]
    require_budget(db, user, "text")
    platform_clause = {
        "general": "a general online store listing",
        "etsy": "an Etsy handmade-style listing",
        "amazon": "an Amazon listing with scannable benefit bullets",
        "shopify": "a Shopify product page",
        "social": "a social media shop post",
        "seo": "a search-optimized (SEO) product page",
    }[platform]
    audience_clause = (
        f" The buyers are: \"{audience_clean}\"." if audience_clean else "")
    features_clause = (
        f" True features to use: \"{features_clean}\"." if features_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {tone} product description for {platform_clause} "
        f"selling: \"{clean}\".{audience_clause}{features_clause} "
        "Reply in exactly this shape: first line a punchy product "
        "headline, then 'Description:' with 2 short paragraphs, then "
        "'Why you'll love it:' with 4 benefit bullets, then "
        "'Keywords:' with 8 search keywords separated by commas, "
        "then 'Call to action:' with one line. Only claim benefits "
        "that follow from the product and features given — invent "
        "no certifications, reviews, prices, or guarantees. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="product_description",
        title=title_line or f"Product — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"platform": platform, "tone": tone,
              "audience": audience_clean, "features": features_clean,
              "model": model, "status": "draft",
              "note": "Draft copy only — nothing was published or listed; review every claim before posting."},
    )


def generate_voice_lines(db, user, *, character, mood="heroic", count=5):
    """Character Voice Lines Maker: AI-written lines, real voice MP3.

    The text model writes the lines, then the real ElevenLabs
    voice speaks them. No voice connected -> honest 503 and
    nothing is saved (same rule as the Ringtone Maker)."""
    maker = maker_or_422("voice_lines")
    plans.require_feature(db, user, maker["feature"])
    if mood not in VOICE_LINE_MOODS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"mood must be one of {list(VOICE_LINE_MOODS)}")
    if mood in VOICE_LINE_CREATOR_MOODS:
        plans.require_feature(db, user, "makers_full")
    count = int(count)
    if count < 1 or count > VOICE_LINE_MAX:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"count must be between 1 and {VOICE_LINE_MAX}")
    if count > VOICE_LINE_STARTER_MAX:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(character)
    require_budget(db, user, "text")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} short {mood} voice lines for this character: "
        f"\"{clean}\". Reply in exactly this shape: first line a "
        "short title, then the lines as numbered lines '1. ...', "
        "each line one or two spoken sentences in the character's "
        "own voice, varied (a greeting, a battle or catchphrase "
        "line, a victory or goodbye line). No stage directions, "
        "no extra commentary.",
    )
    lines = []
    for ln in text.splitlines():
        match = re.match(r"^\s*\d+[.)]\s*(.+)$", ln)
        if match:
            lines.append(match.group(1).strip().strip("\""))
    if not lines:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI model returned no usable voice lines, so nothing was made. Nothing was faked.",
        )
    spoken = " ... ".join(lines)[:900]
    audio_bytes, voice_provider = _synthesize_voice(
        db, user, spoken, what="voice lines")
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    row = m.AiCreation(
        user_id=user.id,
        kind="voice_lines",
        title=(title_line or f"Voice lines — {clean[:60]}")[:200],
        prompt=clean,
        provider=voice_provider,
        license=AUDIO_LICENSE,
        content_type="audio/mpeg",
        image_bytes=audio_bytes,
        text_content=text,
        meta={"character": clean, "mood": mood,
              "count_requested": count, "count_found": len(lines),
              "lines": lines, "spoken_chars": len(spoken),
              "text_provider": provider, "model": model,
              "format": "mp3",
              "note": "Lines written by the AI text model and spoken by the real AI voice (premade voice, not a clone)."},
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


# ----- cover letter / email / blurb / playlist / card (build 16)
def _option_or_422(value, options, name):
    if value not in options:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"{name} must be one of {list(options)}")
    return value


def generate_cover_letter(db, user, *, job, experience="",
                          tone="professional", length="medium"):
    """Cover Letter Maker: a draft letter for a job application.

    Draft only — nothing is sent or submitted anywhere; meta
    says to review every claim before using it."""
    maker = maker_or_422("cover_letter")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(tone, COVER_LETTER_TONES, "tone")
    if tone in COVER_LETTER_CREATOR_TONES:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(length, COVER_LETTER_LENGTHS, "length")
    if length in COVER_LETTER_CREATOR_LENGTHS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(job)
    exp_clean = " ".join((experience or "").split()).strip()[:1000]
    require_budget(db, user, "text")
    words = {"short": "about 150", "medium": "about 300",
             "long": "about 500"}[length]
    exp_clause = (
        f" The applicant's true experience: \"{exp_clean}\"."
        if exp_clean else
        " No experience was given — write warm general lines and "
        "leave [brackets] where the applicant should add specifics.")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {tone} cover letter ({words} words) applying for: "
        f"\"{clean}\".{exp_clause} Reply in exactly this shape: "
        "first line a short title, then 'Dear Hiring Team,' then "
        "the letter in paragraphs (why this job, what the applicant "
        "brings, a confident closing asking for an interview), then "
        "'Sincerely,' and a sign-off line. Only claim experience "
        "that was given — invent no employers, degrees, dates, or "
        "numbers. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="cover_letter",
        title=title_line or f"Cover letter — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"tone": tone, "length": length, "experience": exp_clean,
              "word_count": len(text.split()), "model": model,
              "status": "draft",
              "note": "Draft cover letter only — nothing was sent or submitted; review every claim and add your name before using it."},
    )


def generate_email_writer(db, user, *, purpose, recipient="",
                          tone="professional", length="medium"):
    """Email Writer: subject options + a draft email.

    Draft only — the maker never sends email; meta says to
    review and send it yourself."""
    maker = maker_or_422("email_writer")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(tone, EMAIL_TONES, "tone")
    if tone in EMAIL_CREATOR_TONES:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(length, EMAIL_LENGTHS, "length")
    if length in EMAIL_CREATOR_LENGTHS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(purpose)
    recip_clean = " ".join((recipient or "").split()).strip()[:200]
    require_budget(db, user, "text")
    words = {"short": "about 80", "medium": "about 180",
             "long": "about 350"}[length]
    recip_clause = (
        f" It is addressed to: \"{recip_clean}\"." if recip_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {tone} email ({words} words) for this purpose: "
        f"\"{clean}\".{recip_clause} Reply in exactly this shape: "
        "first line a short title, then 'Subject options:' with 3 "
        "subject lines as numbered lines '1. ...', then 'Email:' "
        "with a greeting, the message in short paragraphs, one "
        "clear ask or next step, and a sign-off. Do not invent "
        "specific facts, names, dates, or promises that were not "
        "given — use [brackets] where details are missing. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="email_writer",
        title=title_line or f"Email — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"tone": tone, "length": length, "recipient": recip_clean,
              "word_count": len(text.split()), "model": model,
              "status": "draft",
              "note": "Draft email only — nothing was sent; review it, fill any [brackets], and send it yourself."},
    )


def generate_story_blurb(db, user, *, summary, genre="fantasy",
                         style="epic", count=5):
    """Story Title + Blurb Maker: title options + back-cover copy."""
    maker = maker_or_422("story_blurb")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(genre, STORY_GENRES, "genre")
    _option_or_422(style, BLURB_STYLES, "style")
    if style in BLURB_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = int(count)
    if count < 1 or count > BLURB_MAX:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"count must be between 1 and {BLURB_MAX}")
    if count > BLURB_STARTER_MAX:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(summary)
    require_budget(db, user, "text")
    text, provider, model = _generate_text(
        db, user,
        f"For this {genre} story: \"{clean}\", write {style} "
        f"title and blurb copy. Reply in exactly this shape: first "
        f"line a short title, then 'Title options:' with {count} "
        "titles as numbered lines '1. ...', then 'Blurb:' with a "
        "back-cover blurb of about 120 words that hooks without "
        "spoiling the ending, then 'Tagline:' with one punchy "
        "line. Base everything only on the story given — invent "
        "no characters or plot twists that contradict it. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="story_blurb",
        title=title_line or f"Story blurb — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"genre": genre, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("blurb",)),
              "model": model,
              "note": "Title and blurb ideas for your story — pick a favorite and make it yours."},
    )


def generate_workout_playlist(db, user, *, workout, genre="mixed",
                              energy="high", count=10):
    """Workout Playlist Maker: playlist ideas for a workout.

    Ideas only — nothing is played, downloaded, or added to any
    music service; meta says to check availability."""
    maker = maker_or_422("workout_playlist")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(genre, PLAYLIST_GENRES, "genre")
    if genre in PLAYLIST_CREATOR_GENRES:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(energy, PLAYLIST_ENERGIES, "energy")
    if energy in PLAYLIST_CREATOR_ENERGIES:
        plans.require_feature(db, user, "makers_full")
    count = int(count)
    if count < 1 or count > PLAYLIST_MAX:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"count must be between 1 and {PLAYLIST_MAX}")
    if count > PLAYLIST_STARTER_MAX:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(workout)
    require_budget(db, user, "text")
    genre_clause = "a mix of genres" if genre == "mixed" else genre.replace("_", "-")
    text, provider, model = _generate_text(
        db, user,
        f"Build a {energy}-energy workout playlist idea list with "
        f"{count} tracks ({genre_clause}) for: \"{clean}\". Reply "
        "in exactly this shape: first line a short playlist title, "
        "then the tracks as numbered lines '1. Song — Artist "
        "(why it fits, in a few words)', ordered as a workout arc "
        "(warm-up, peak, cool-down), then 'Search tip:' with one "
        "line for finding these in a music app. Only name real, "
        "well-known songs you are confident exist — if unsure of a "
        "title, describe the style to search for instead of "
        "inventing a song. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="workout_playlist",
        title=title_line or f"Workout playlist — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"genre": genre, "energy": energy,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("search tip",)),
              "model": model, "status": "ideas",
              "note": "Playlist ideas only — nothing was played, downloaded, or added anywhere; search each track in your music app and check availability."},
    )


def generate_trading_card(db, user, *, prompt, style=None,
                          card_name="", power_line="", rarity="rare"):
    """Trading Card Maker: portrait card art, name/power baked in."""
    maker = maker_or_422("trading_card")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(rarity, CARD_RARITIES, "rarity")
    if rarity in CARD_CREATOR_RARITIES:
        plans.require_feature(db, user, "makers_full")
    name_clean = " ".join((card_name or "").split()).strip()[:60]
    power_clean = " ".join((power_line or "").split()).strip()[:80]
    row = generate_image(
        db, user, kind="trading_card", prompt=prompt, style=style,
        title=(name_clean or prompt)[:200],
        meta={"card_name": name_clean, "power_line": power_clean,
              "rarity": rarity},
    )
    bottom = " · ".join(
        part for part in (rarity.upper(), power_clean) if part)
    baked_bytes, baked = bake_book_cover_text(
        row.image_bytes or b"", name_clean or prompt, bottom)
    if baked:
        row.image_bytes = baked_bytes
        row.content_type = "image/jpeg"
    row.meta = {**(row.meta or {}), "text_baked": baked}
    db.commit()
    db.refresh(row)
    return row



# ----- thank-you / invitation / bio / username / outline / dialogue (build 17)
def _count_or_422(count, maximum, starter_max, db, user):
    count = int(count)
    if count < 1 or count > maximum:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail=f"count must be between 1 and {maximum}")
    if count > starter_max:
        plans.require_feature(db, user, "makers_full")
    return count


def generate_thank_you_note(db, user, *, thanks, recipient="",
                            tone="heartfelt", length="short"):
    """Thank-You Note Writer: a draft note of gratitude.

    Draft only — nothing is sent anywhere; meta says to make
    it personal before sending it yourself."""
    maker = maker_or_422("thank_you_note")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(tone, THANK_YOU_TONES, "tone")
    if tone in THANK_YOU_CREATOR_TONES:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(length, THANK_YOU_LENGTHS, "length")
    if length in THANK_YOU_CREATOR_LENGTHS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(thanks)
    recip_clean = " ".join((recipient or "").split()).strip()[:200]
    require_budget(db, user, "text")
    words = {"short": "about 60", "medium": "about 120",
             "long": "about 220"}[length]
    recip_clause = (
        f' It is for: "{recip_clean}".' if recip_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {tone} thank-you note ({words} words) thanking "
        f"someone for: \"{clean}\".{recip_clause} Reply in exactly "
        "this shape: first line a short title, then a warm greeting, "
        "then the note (name the kind thing, say what it meant, end "
        "with a kind wish), then a sign-off line. Only use details "
        "that were given — use [brackets] where a name or detail is "
        "missing. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="thank_you_note",
        title=title_line or f"Thank-you note — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"tone": tone, "length": length, "recipient": recip_clean,
              "word_count": len(text.split()), "model": model,
              "status": "draft",
              "note": "Draft thank-you note only — nothing was sent; add a personal detail and send it yourself."},
    )


def generate_invitation(db, user, *, event, details="",
                        occasion="party", style="classic", count=3):
    """Invitation Wording Maker: wording options + RSVP line.

    Draft wording only — nothing is sent or printed; meta
    says to double-check the date, time, and place."""
    maker = maker_or_422("invitation")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(occasion, INVITE_OCCASIONS, "occasion")
    _option_or_422(style, INVITE_STYLES, "style")
    if style in INVITE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, INVITE_MAX, INVITE_STARTER_MAX, db, user)
    clean = _clean_prompt(event)
    details_clean = " ".join((details or "").split()).strip()[:300]
    require_budget(db, user, "text")
    details_clause = (
        f' True details to include: "{details_clean}".'
        if details_clean else
        " No date or place was given — leave [brackets] for them.")
    text, provider, model = _generate_text(
        db, user,
        f"Write {style} invitation wording for a "
        f"{occasion.replace('_', ' ')}: \"{clean}\".{details_clause} "
        "Reply in exactly this shape: first line a short title, then "
        f"'Wording options:' with {count} options as numbered lines "
        "'1. ...' (each a complete short invitation: who is invited, "
        "what is happening, when and where), then 'RSVP line:' with "
        "one friendly reply-by line. Only use details that were "
        "given — invent no dates, addresses, or names. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="invitation",
        title=title_line or f"Invitation — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"occasion": occasion, "style": style,
              "details": details_clean,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("rsvp",)),
              "model": model, "status": "draft",
              "note": "Draft invitation wording only — nothing was sent or printed; double-check the date, time, and place before you share it."},
    )


def generate_social_bio(db, user, *, about, platform="instagram",
                        tone="bold", count=5):
    """Social Bio Maker: short profile bio options.

    Drafts only — nothing is posted to any platform; meta
    says to check the platform's character limit."""
    maker = maker_or_422("social_bio")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(platform, BIO_PLATFORMS, "platform")
    if platform in BIO_CREATOR_PLATFORMS:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(tone, BIO_TONES, "tone")
    count = _count_or_422(count, BIO_MAX, BIO_STARTER_MAX, db, user)
    clean = _clean_prompt(about)
    require_budget(db, user, "text")
    platform_clause = {
        "instagram": "an Instagram bio (short lines, emoji welcome)",
        "tiktok": "a TikTok bio (very short and punchy)",
        "x": "an X (Twitter) bio (one or two short lines)",
        "youtube": "a YouTube channel bio (what viewers will find)",
        "general": "a general social profile bio",
        "linkedin": "a LinkedIn headline and summary opener (professional)",
    }[platform]
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {tone} options for {platform_clause} about: "
        f"\"{clean}\". Reply in exactly this shape: first line a "
        "short title, then the bios as numbered lines '1. ...' "
        "(each under 150 characters, varied angles), then 'Tip:' "
        "with one line on picking and personalizing one. Only claim "
        "things that were given — invent no follower counts, awards, "
        "or credentials. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="social_bio",
        title=title_line or f"Social bio — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"platform": platform, "tone": tone,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft bios only — nothing was posted anywhere; check your platform's character limit before pasting one in."},
    )


def generate_username_gen(db, user, *, vibe, style="cool", count=10):
    """Username Generator: username ideas matched to a vibe.

    Ideas only — availability on any platform is NOT checked;
    meta says so plainly."""
    maker = maker_or_422("username_gen")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, USERNAME_STYLES, "style")
    if style in USERNAME_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, USERNAME_MAX, USERNAME_STARTER_MAX, db, user)
    clean = _clean_prompt(vibe)
    require_budget(db, user, "text")
    text, provider, model = _generate_text(
        db, user,
        f"Invent {count} {style} usernames for someone into: "
        f"\"{clean}\". Reply in exactly this shape: first line a "
        "short title, then the usernames as numbered lines "
        "'1. username — why it fits, in a few words'. Usernames "
        "use only letters, numbers, dots, and underscores, no "
        "spaces, each under 24 characters, all different. Then "
        "'Tip:' with one line on making a taken name your own. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="username_gen",
        title=title_line or f"Usernames — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "ideas",
              "note": "Username ideas only — availability on any platform was not checked, so try your favorite and tweak it if it is taken."},
    )


def generate_chapter_outline(db, user, *, premise, genre="fantasy",
                             style="classic", count=8):
    """Chapter Outline Maker: chapter-by-chapter story outline."""
    maker = maker_or_422("chapter_outline")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(genre, STORY_GENRES, "genre")
    _option_or_422(style, OUTLINE_STYLES, "style")
    if style in OUTLINE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, OUTLINE_MAX, OUTLINE_STARTER_MAX, db, user)
    clean = _clean_prompt(premise)
    require_budget(db, user, "text")
    style_clause = {
        "classic": "a classic beginning-middle-end arc",
        "twisty": "a twisty arc with a mid-story reversal",
        "epic": "an epic quest arc with rising stakes",
        "mystery_box": "a mystery-box arc where each chapter answers one question and raises a bigger one",
    }[style]
    text, provider, model = _generate_text(
        db, user,
        f"Outline a {genre} story with {style_clause} from this "
        f"premise: \"{clean}\". Reply in exactly this shape: first "
        "line a short title, then 'Chapters:' with "
        f"{count} chapters as numbered lines '1. Chapter title — "
        "what happens and the hook that ends it, in one or two "
        "sentences', then 'Ending hook:' with one line on how the "
        "final chapter pays off the premise. Build only on the "
        "premise given. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="chapter_outline",
        title=title_line or f"Chapter outline — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"genre": genre, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("ending hook",)),
              "model": model,
              "note": "An outline to build on — rename chapters and move beats until it feels like your story."},
    )


def generate_dialogue_scene(db, user, *, scene, genre="fantasy",
                            mood="heartfelt", length="medium"):
    """Character Dialogue Scene Maker: a scene in dialogue."""
    maker = maker_or_422("dialogue_scene")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(genre, STORY_GENRES, "genre")
    _option_or_422(mood, DIALOGUE_MOODS, "mood")
    if mood in DIALOGUE_CREATOR_MOODS:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(length, DIALOGUE_LENGTHS, "length")
    if length in DIALOGUE_CREATOR_LENGTHS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(scene)
    require_budget(db, user, "text")
    words = {"short": "about 200", "medium": "about 400",
             "long": "about 700"}[length]
    text, provider, model = _generate_text(
        db, user,
        f"Write a {mood} {genre} dialogue scene ({words} words) "
        f"from this setup: \"{clean}\". Reply in exactly this "
        "shape: first line a short scene title, then the scene as "
        "dialogue lines 'NAME: what they say' with light stage "
        "directions in [brackets] between lines, each character "
        "with a distinct voice, ending on a line that changes "
        "something between them. Invent names only if none were "
        "given. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="dialogue_scene",
        title=title_line or f"Dialogue scene — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"genre": genre, "mood": mood, "length": length,
              "word_count": len(text.split()), "model": model,
              "note": "A draft scene — read it aloud and tune each voice until it sounds like your characters."},
    )


# ----- apology / congrats / welcome / event / backstory / lore (build 18)
def generate_apology_letter(db, user, *, situation, recipient="",
                            tone="sincere", length="short"):
    """Apology Letter Writer: a draft apology that owns it.

    Draft only — nothing is sent anywhere; meta says to make
    it your own words before sending it yourself."""
    maker = maker_or_422("apology_letter")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(tone, APOLOGY_TONES, "tone")
    if tone in APOLOGY_CREATOR_TONES:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(length, APOLOGY_LENGTHS, "length")
    if length in APOLOGY_CREATOR_LENGTHS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(situation)
    recip_clean = " ".join((recipient or "").split()).strip()[:200]
    require_budget(db, user, "text")
    words = {"short": "about 80", "medium": "about 160",
             "long": "about 300"}[length]
    recip_clause = (
        f' It is for: "{recip_clean}".' if recip_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {tone} apology letter ({words} words) for this "
        f"situation: \"{clean}\".{recip_clause} Reply in exactly "
        "this shape: first line a short title, then a greeting, "
        "then the letter (own the mistake plainly with no excuses, "
        "name the impact it may have had, say what will change, "
        "and ask for a chance to make it right), then a sign-off "
        "line. Only use details that were given — use [brackets] "
        "where a name or detail is missing. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="apology_letter",
        title=title_line or f"Apology letter — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"tone": tone, "length": length, "recipient": recip_clean,
              "word_count": len(text.split()), "model": model,
              "status": "draft",
              "note": "Draft apology only — nothing was sent; put it in your own words before sending it yourself, and get proper advice first for anything legal or serious."},
    )


def generate_congrats_message(db, user, *, achievement, recipient="",
                              occasion="general", tone="heartfelt",
                              count=3):
    """Congratulations Message Maker: message options.

    Drafts only — nothing is sent anywhere; meta says so."""
    maker = maker_or_422("congrats_message")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(occasion, CONGRATS_OCCASIONS, "occasion")
    if occasion in CONGRATS_CREATOR_OCCASIONS:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(tone, CONGRATS_TONES, "tone")
    count = _count_or_422(count, CONGRATS_MAX, CONGRATS_STARTER_MAX, db, user)
    clean = _clean_prompt(achievement)
    recip_clean = " ".join((recipient or "").split()).strip()[:200]
    require_budget(db, user, "text")
    recip_clause = (
        f' It is for: "{recip_clean}".' if recip_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {tone} congratulations message options "
        f"for a {occasion.replace('_', ' ')}: \"{clean}\"."
        f"{recip_clause} Reply in exactly this shape: first line "
        "a short title, then the messages as numbered lines "
        "'1. ...' (each complete and ready to copy, varied "
        "angles), then 'Tip:' with one line on adding a personal "
        "detail. Only use details that were given — invent no "
        "names, dates, or numbers. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="congrats_message",
        title=title_line or f"Congratulations — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"occasion": occasion, "tone": tone,
              "recipient": recip_clean,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft congratulations messages only — nothing was sent; add a personal detail and send your favorite yourself."},
    )


def generate_welcome_message(db, user, *, welcome, audience="team",
                             tone="warm", count=3):
    """Welcome Message Maker: welcome options for newcomers.

    Drafts only — nothing is sent or posted; meta says so."""
    maker = maker_or_422("welcome_message")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(audience, WELCOME_AUDIENCES, "audience")
    _option_or_422(tone, WELCOME_TONES, "tone")
    if tone in WELCOME_CREATOR_TONES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, WELCOME_MAX, WELCOME_STARTER_MAX, db, user)
    clean = _clean_prompt(welcome)
    require_budget(db, user, "text")
    tone_clause = ("galaxy-themed (stars, orbits, and cosmic "
                   "wonder, still clear and kind)"
                   if tone == "galaxy" else tone)
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {tone_clause} welcome message options "
        f"for {audience} joining or arriving at: \"{clean}\". "
        "Reply in exactly this shape: first line a short title, "
        "then the messages as numbered lines '1. ...' (each "
        "complete: a warm hello, what to expect, and one clear "
        "first step), then 'Tip:' with one line on personalizing "
        "one with a name. Only use details that were given — "
        "invent no dates, links, or rules. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="welcome_message",
        title=title_line or f"Welcome message — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": audience, "tone": tone,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft welcome messages only — nothing was sent or posted; add names and real details before you share one."},
    )


def generate_event_description(db, user, *, event, details="",
                               style="exciting", length="medium"):
    """Event Description Maker: listing-style description.

    Draft only — nothing is published or booked; meta says
    to double-check date, time, place, and price."""
    maker = maker_or_422("event_description")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, EVENT_STYLES, "style")
    if style in EVENT_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(length, EVENT_LENGTHS, "length")
    if length in EVENT_CREATOR_LENGTHS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(event)
    details_clean = " ".join((details or "").split()).strip()[:300]
    require_budget(db, user, "text")
    words = {"short": "about 80", "medium": "about 160",
             "long": "about 300"}[length]
    details_clause = (
        f' True details to include: "{details_clean}".'
        if details_clean else
        " No date, place, or price was given — leave [brackets] for them.")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style} event description ({words} words) for: "
        f"\"{clean}\".{details_clause} Reply in exactly this "
        "shape: first line a short title, then the description "
        "(a hook, what guests will experience, who it is for), "
        "then 'Highlights:' with 3 short lines starting '- ', "
        "then 'Good to know:' with one practical line. Only use "
        "details that were given — invent no dates, addresses, "
        "prices, or performers. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="event_description",
        title=title_line or f"Event description — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"style": style, "length": length,
              "details": details_clean,
              "word_count": len(text.split()), "model": model,
              "status": "draft",
              "note": "Draft event description only — nothing was published or booked; double-check the date, time, place, and price before you post it."},
    )


def generate_character_backstory(db, user, *, character,
                                 genre="fantasy", style="heroic",
                                 length="medium"):
    """Character Backstory Maker: origin to story hook."""
    maker = maker_or_422("character_backstory")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(genre, STORY_GENRES, "genre")
    _option_or_422(style, BACKSTORY_STYLES, "style")
    if style in BACKSTORY_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(length, BACKSTORY_LENGTHS, "length")
    if length in BACKSTORY_CREATOR_LENGTHS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(character)
    require_budget(db, user, "text")
    words = {"short": "about 200", "medium": "about 400",
             "long": "about 700"}[length]
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style} {genre} character backstory ({words} "
        f"words) for: \"{clean}\". Reply in exactly this shape: "
        "first line a short title, then sections 'Origin:', "
        "'The wound:', 'The gift:', 'The secret:', and 'Story "
        "hook:' — each a short paragraph, the hook ending on the "
        "choice that starts their story. Build only on the "
        "character given. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="character_backstory",
        title=title_line or f"Backstory — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"genre": genre, "style": style, "length": length,
              "word_count": len(text.split()), "model": model,
              "note": "A draft backstory — keep the parts that feel true and rewrite the rest in your own voice."},
    )


def generate_world_lore(db, user, *, world, genre="fantasy",
                        entry_type="place", style="classic"):
    """World Lore Entry Maker: one lore entry with hooks."""
    maker = maker_or_422("world_lore")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(genre, STORY_GENRES, "genre")
    _option_or_422(entry_type, LORE_TYPES, "entry_type")
    if entry_type in LORE_CREATOR_TYPES:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(style, LORE_STYLES, "style")
    if style in LORE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(world)
    require_budget(db, user, "text")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style} {genre} world lore entry about a "
        f"{entry_type} for this world: \"{clean}\". Reply in "
        "exactly this shape: first line a short title naming the "
        f"{entry_type}, then 'The entry:' with the lore in two "
        "or three paragraphs (what it is, its history, and what "
        "people believe about it), then 'Story hooks:' with 3 "
        "short lines starting '- '. Build only on the world "
        "given. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="world_lore",
        title=title_line or f"World lore — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"genre": genre, "entry_type": entry_type,
              "style": style,
              "word_count": len(text.split()), "model": model,
              "note": "A draft lore entry — bend it until it fits your world's rules, then add it to your story bible."},
    )


# ----- farewell / get-well / holiday / review / faq / mission (build 19)
def generate_farewell_message(db, user, *, farewell, recipient="",
                              tone="heartfelt", length="short"):
    """Farewell / Goodbye Message Maker: a kind draft goodbye.

    Draft only — nothing is sent anywhere; meta says to make
    it your own words before sending it yourself."""
    maker = maker_or_422("farewell_message")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(tone, FAREWELL_TONES, "tone")
    if tone in FAREWELL_CREATOR_TONES:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(length, FAREWELL_LENGTHS, "length")
    if length in FAREWELL_CREATOR_LENGTHS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(farewell)
    recip_clean = " ".join((recipient or "").split()).strip()[:200]
    require_budget(db, user, "text")
    words = {"short": "about 80", "medium": "about 160",
             "long": "about 300"}[length]
    recip_clause = (
        f' It is for: "{recip_clean}".' if recip_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {tone} farewell / goodbye message ({words} "
        f"words) for this situation: \"{clean}\".{recip_clause} "
        "Reply in exactly this shape: first line a short title, "
        "then a greeting, then the message (thank them for "
        "specific good things, say plainly that you are saying "
        "goodbye and why if a reason was given, wish them well, "
        "and leave the door open to stay in touch), then a "
        "sign-off line. Only use details that were given — use "
        "[brackets] where a name or detail is missing. No extra "
        "commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="farewell_message",
        title=title_line or f"Farewell message — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"tone": tone, "length": length, "recipient": recip_clean,
              "word_count": len(text.split()), "model": model,
              "status": "draft",
              "note": "Draft farewell message only — nothing was sent; put it in your own words before sending it yourself."},
    )


def generate_get_well_message(db, user, *, situation, recipient="",
                              tone="warm", count=3):
    """Get-Well Message Maker: message options to lift spirits.

    Drafts only — nothing is sent anywhere; meta says so, and
    that it is not medical advice."""
    maker = maker_or_422("get_well_message")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(tone, GET_WELL_TONES, "tone")
    if tone in GET_WELL_CREATOR_TONES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, GET_WELL_MAX, GET_WELL_STARTER_MAX, db, user)
    clean = _clean_prompt(situation)
    recip_clean = " ".join((recipient or "").split()).strip()[:200]
    require_budget(db, user, "text")
    tone_clause = ("galaxy-themed (stars and cosmic comfort, "
                   "still kind and clear)"
                   if tone == "galaxy" else tone)
    recip_clause = (
        f' It is for: "{recip_clean}".' if recip_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {tone_clause} get-well message options "
        f"for this situation: \"{clean}\".{recip_clause} Reply "
        "in exactly this shape: first line a short title, then "
        "the messages as numbered lines '1. ...' (each complete "
        "and ready to copy: sympathy, encouragement, and a "
        "concrete offer to help), then 'Tip:' with one line on "
        "adding a personal detail. Give no medical advice and "
        "make no promises about recovery. Only use details that "
        "were given — invent no names, diagnoses, or dates. No "
        "extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="get_well_message",
        title=title_line or f"Get-well message — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"tone": tone, "recipient": recip_clean,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft get-well messages only — nothing was sent, and this is not medical advice; add a personal detail and send your favorite yourself."},
    )


def generate_holiday_greeting(db, user, *, context, recipient="",
                              holiday="christmas", tone="warm",
                              count=3):
    """Holiday Greeting Writer: greeting options for cards.

    Drafts only — nothing is sent anywhere; meta says so."""
    maker = maker_or_422("holiday_greeting")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(holiday, HOLIDAY_KINDS, "holiday")
    if holiday in HOLIDAY_CREATOR_KINDS:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(tone, HOLIDAY_TONES, "tone")
    count = _count_or_422(count, HOLIDAY_MAX, HOLIDAY_STARTER_MAX, db, user)
    clean = _clean_prompt(context)
    recip_clean = " ".join((recipient or "").split()).strip()[:200]
    require_budget(db, user, "text")
    holiday_clause = (
        "a galaxy festival (an invented star celebration with "
        "nebula lights and orb wishes)"
        if holiday == "galaxy_festival"
        else f"the {holiday.replace('_', ' ')} holiday")
    recip_clause = (
        f' It is for: "{recip_clean}".' if recip_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {tone} holiday greeting options for "
        f"{holiday_clause}, for: \"{clean}\".{recip_clause} "
        "Reply in exactly this shape: first line a short title, "
        "then the greetings as numbered lines '1. ...' (each "
        "complete and ready to copy into a card or message, "
        "varied angles), then 'Tip:' with one line on adding a "
        "personal detail. Only use details that were given — "
        "invent no names, dates, or family news. No extra "
        "commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="holiday_greeting",
        title=title_line or f"Holiday greeting — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"holiday": holiday, "tone": tone,
              "recipient": recip_clean,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft holiday greetings only — nothing was sent; add a personal detail and send your favorite yourself."},
    )



def generate_new_year_transition(db, user, *, option="welcome_2027",
                                 output="card", recipient="", message="",
                                 photo_bytes=None, likeness_consent=False):
    """Goodbye 2026 / Welcome 2027 card PNG or clip GIF.

    Same tier feature as the Christmas/holiday makers
    (holiday_greeting_maker), owner-approved Dec 21, 2026.
    Likeness consent enforced before any photo is used.
    """
    from . import new_year
    maker = maker_or_422("new_year_transition")
    plans.require_feature(db, user, maker["feature"])
    require_budget(db, user, "image")
    try:
        data, ctype, w, h = new_year.render_bytes(
            option=option, output=output, recipient=recipient[:200],
            message=message[:200], photo_bytes=photo_bytes,
            likeness_consent=likeness_consent)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))
    row = m.AiCreation(
        user_id=user.id, kind="new_year_transition",
        title=new_year.TITLES[option], prompt=message or new_year.SUBTITLES[option],
        style=option, aspect="4:5", width=w, height=h,
        provider="magic_of_ai", license="Rendered in Magic of AI (free, original galaxy art).",
        content_type=ctype, image_bytes=data,
        meta={"option": option, "output": output, "recipient": recipient[:200],
              "download": True, "consent_required_for_likeness": True,
              "likeness_consent": bool(likeness_consent and photo_bytes)})
    db.add(row); db.commit(); db.refresh(row)
    return row

def generate_review_helper(db, user, *, subject, experience="",
                           stars=5, tone="friendly", length="short"):
    """Review Writer Helper: a draft review from own experience.

    Draft only — nothing is posted anywhere; meta says to post
    it only if it matches your real experience."""
    maker = maker_or_422("review_helper")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(tone, REVIEW_TONES, "tone")
    if tone in REVIEW_CREATOR_TONES:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(length, REVIEW_LENGTHS, "length")
    if length in REVIEW_CREATOR_LENGTHS:
        plans.require_feature(db, user, "makers_full")
    stars = int(stars)
    if stars < 1 or stars > 5:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="stars must be between 1 and 5")
    clean = _clean_prompt(subject)
    exp_clean = " ".join((experience or "").split()).strip()[:400]
    require_budget(db, user, "text")
    words = {"short": "about 60", "medium": "about 120",
             "long": "about 220"}[length]
    exp_clause = (
        f' My own experience: "{exp_clean}".'
        if exp_clean else
        " No experience details were given — leave [brackets] "
        "for what actually happened.")
    text, provider, model = _generate_text(
        db, user,
        f"Help me write a {tone} {stars}-star review ({words} "
        f"words) of: \"{clean}\".{exp_clause} Reply in exactly "
        "this shape: first line a short review headline, then "
        "the review (what it was like, what stood out, and who "
        "it is or is not for), then 'One-line summary:' with "
        "one line. Build only on the experience given — invent "
        "no visits, purchases, prices, names, or details, and "
        "keep the tone fair and honest for the star rating. No "
        "extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="review_helper",
        title=title_line or f"Review draft — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"experience": exp_clean, "stars": stars,
              "tone": tone, "length": length,
              "word_count": len(text.split()), "model": model,
              "status": "draft",
              "note": "Draft review only — nothing was posted; post it only if every line matches your own real experience, and edit it into your own words first."},
    )


def generate_faq_generator(db, user, *, topic, details="",
                           style="friendly", count=5):
    """FAQ Generator: question-and-answer pairs for a topic.

    Draft only — nothing is published anywhere; meta says to
    check facts, prices, and policies before publishing."""
    maker = maker_or_422("faq_generator")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, FAQ_STYLES, "style")
    if style in FAQ_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, FAQ_MAX, FAQ_STARTER_MAX, db, user)
    clean = _clean_prompt(topic)
    details_clean = " ".join((details or "").split()).strip()[:400]
    require_budget(db, user, "text")
    details_clause = (
        f' True details to use: "{details_clean}".'
        if details_clean else
        " No facts were given — leave [brackets] for prices, "
        "policies, times, and links.")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style} FAQ with {count} questions for: "
        f"\"{clean}\".{details_clause} Reply in exactly this "
        "shape: first line a short title, then the pairs as "
        "numbered lines '1. Question?' each followed by an "
        "'Answer:' line (clear, helpful, one to three "
        "sentences), covering what it is, who it is for, how "
        "it works, cost, and getting started where they fit. "
        "Only use details that were given — invent no prices, "
        "policies, guarantees, or contact details. No extra "
        "commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="faq_generator",
        title=title_line or f"FAQ — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"details": details_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count(text),
              "model": model, "status": "draft",
              "note": "Draft FAQ only — nothing was published; check every fact, price, and policy (and fill the [brackets]) before you post it."},
    )


def generate_mission_statement(db, user, *, project, values="",
                               style="bold", count=3):
    """Mission Statement Maker: mission options for a project.

    Drafts only — nothing is published anywhere; meta says so."""
    maker = maker_or_422("mission_statement")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, MISSION_STYLES, "style")
    if style in MISSION_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, MISSION_MAX, MISSION_STARTER_MAX, db, user)
    clean = _clean_prompt(project)
    values_clean = " ".join((values or "").split()).strip()[:300]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still clear about the mission)"
                    if style == "galaxy" else style)
    values_clause = (
        f' Values to reflect: "{values_clean}".'
        if values_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {style_clause} mission statement "
        f"options for: \"{clean}\".{values_clause} Reply in "
        "exactly this shape: first line a short title, then "
        "the options as numbered lines '1. ...' (each one or "
        "two sentences: who you serve, what you do, and why "
        "it matters), then 'Tip:' with one line on picking "
        "and sharpening a favorite. Only use details that "
        "were given — invent no numbers, awards, or history. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="mission_statement",
        title=title_line or f"Mission statement — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"values": values_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft mission statements only — nothing was published; pick a favorite and sharpen it until it sounds like you."},
    )


# ----- slogan / birthday / flashcards / packing / habit / newsletter (build 20)
def generate_slogan_tagline(db, user, *, project, audience="",
                            style="bold", count=5):
    """Slogan + Tagline Maker: slogan options for a project.

    Drafts only — nothing is published anywhere; meta says to
    check a favorite is not already in use."""
    maker = maker_or_422("slogan_tagline")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, SLOGAN_STYLES, "style")
    if style in SLOGAN_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, SLOGAN_MAX, SLOGAN_STARTER_MAX, db, user)
    clean = _clean_prompt(project)
    audience_clean = " ".join((audience or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still short and clear)"
                    if style == "galaxy" else style)
    audience_clause = (
        f' It is for: "{audience_clean}".' if audience_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {style_clause} slogan / tagline options "
        f"for: \"{clean}\".{audience_clause} Reply in exactly "
        "this shape: first line a short title, then the options "
        "as numbered lines '1. ...' (each under eight words, "
        "varied angles, easy to say out loud), then 'Tip:' "
        "with one line on picking and testing a favorite. "
        "Only use details that were given — invent no awards, "
        "numbers, or claims. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="slogan_tagline",
        title=title_line or f"Slogans — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": audience_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft slogans only — nothing was published; check your favorite is not already in use before you put it on anything."},
    )


def generate_birthday_message(db, user, *, context, recipient="",
                              tone="warm", count=3):
    """Birthday Message Maker: message options for a birthday.

    Drafts only — nothing is sent anywhere; meta says so."""
    maker = maker_or_422("birthday_message")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(tone, BIRTHDAY_TONES, "tone")
    if tone in BIRTHDAY_CREATOR_TONES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, BIRTHDAY_MAX, BIRTHDAY_STARTER_MAX, db, user)
    clean = _clean_prompt(context)
    recip_clean = " ".join((recipient or "").split()).strip()[:200]
    require_budget(db, user, "text")
    tone_clause = ("galaxy-themed (stars, orbits, and cosmic "
                   "celebration, still warm and clear)"
                   if tone == "galaxy" else tone)
    recip_clause = (
        f' It is for: "{recip_clean}".' if recip_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {tone_clause} birthday message options "
        f"for: \"{clean}\".{recip_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "messages as numbered lines '1. ...' (each complete "
        "and ready to copy into a card or text, varied "
        "angles), then 'Tip:' with one line on adding a "
        "personal detail. Only use details that were given — "
        "invent no ages, names, or memories. No extra "
        "commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="birthday_message",
        title=title_line or f"Birthday message — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"tone": tone, "recipient": recip_clean,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft birthday messages only — nothing was sent; add a personal detail and send your favorite yourself."},
    )


def generate_study_flashcards(db, user, *, topic, notes="",
                              level="beginner", count=5):
    """Study Flashcards Maker: question-and-answer study cards.

    Study aid only; meta says to check facts against your
    course material."""
    maker = maker_or_422("study_flashcards")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(level, FLASHCARD_LEVELS, "level")
    if level in FLASHCARD_CREATOR_LEVELS:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, FLASHCARD_MAX, FLASHCARD_STARTER_MAX, db, user)
    clean = _clean_prompt(topic)
    notes_clean = " ".join((notes or "").split()).strip()[:400]
    require_budget(db, user, "text")
    notes_clause = (
        f' Build the cards from these notes: "{notes_clean}".'
        if notes_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Make {count} {level} study flashcards for: "
        f"\"{clean}\".{notes_clause} Reply in exactly this "
        "shape: first line a short title, then the cards as "
        "numbered lines '1. Question?' each followed by an "
        "'Answer:' line (short, clear, one fact per card), "
        "then 'Study tip:' with one line on reviewing them. "
        "Keep facts accurate and simple; if unsure of a "
        "detail, leave [brackets] instead of guessing. No "
        "extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="study_flashcards",
        title=title_line or f"Flashcards — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"notes": notes_clean, "level": level,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("study tip",)),
              "model": model, "status": "draft",
              "note": "Study aid only — check every card against your course material before you rely on it for a test."},
    )


def generate_packing_list(db, user, *, trip, details="",
                          style="standard", days=3):
    """Packing List Maker: a grouped checklist for a trip.

    Draft only; meta says to check weather, documents, and
    airline rules yourself."""
    maker = maker_or_422("packing_list")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, PACKING_STYLES, "style")
    if style in PACKING_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    days = int(days)
    if days < 1 or days > PACKING_MAX_DAYS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"days must be between 1 and {PACKING_MAX_DAYS}")
    if days > PACKING_STARTER_MAX_DAYS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(trip)
    details_clean = " ".join((details or "").split()).strip()[:300]
    require_budget(db, user, "text")
    details_clause = (
        f' Details: "{details_clean}".' if details_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style} packing list for a {days}-day trip: "
        f"\"{clean}\".{details_clause} Reply in exactly this "
        "shape: first line a short title, then groups headed "
        "'Documents:', 'Clothes:', 'Toiletries:', and "
        "'Extras:' with short lines starting '- ' under each "
        "(quantities matched to the trip length), then "
        "'Tip:' with one line on packing light. Only use "
        "details that were given — invent no bookings, "
        "weather, or rules. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="packing_list",
        title=title_line or f"Packing list — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"details": details_clean, "style": style,
              "days": days,
              "item_count": sum(1 for ln in text.splitlines()
                                if ln.strip().startswith("- ")),
              "model": model, "status": "draft",
              "note": "Draft packing list only — check the weather, your documents, and airline baggage rules yourself before you travel."},
    )


def generate_habit_plan(db, user, *, habit, routine="",
                        pace="gentle", duration="7_days"):
    """Habit Plan Maker: a small day-by-day starter plan.

    Not medical advice; meta says so, and to start small."""
    maker = maker_or_422("habit_plan")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(pace, HABIT_PACES, "pace")
    if pace in HABIT_CREATOR_PACES:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(duration, HABIT_DURATIONS, "duration")
    if duration in HABIT_CREATOR_DURATIONS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(habit)
    routine_clean = " ".join((routine or "").split()).strip()[:300]
    require_budget(db, user, "text")
    days = int(duration.split("_")[0])
    routine_clause = (
        f' Current routine: "{routine_clean}".'
        if routine_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {pace} {days}-day starter plan to build "
        f"this habit: \"{clean}\".{routine_clause} Reply in "
        "exactly this shape: first line a short title, then "
        "'The tiny first step:' with one small action, then "
        "the days as numbered lines '1. Day 1: ...' (one "
        "small, concrete step per day that builds slowly), "
        "then 'Tip:' with one line on what to do after a "
        "missed day. Keep every step safe and realistic; "
        "give no medical advice and make no health promises. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="habit_plan",
        title=title_line or f"Habit plan — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"routine": routine_clean, "pace": pace,
              "duration": duration,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft habit plan only — this is not medical advice; start small, skip anything that hurts, and talk to a professional for health goals."},
    )


def generate_newsletter_draft(db, user, *, topic, updates="",
                              tone="friendly", length="short"):
    """Newsletter Draft Maker: a draft issue with subject lines.

    Draft only — nothing is sent or published anywhere; meta
    says to check facts and links first."""
    maker = maker_or_422("newsletter_draft")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(tone, NEWSLETTER_TONES, "tone")
    if tone in NEWSLETTER_CREATOR_TONES:
        plans.require_feature(db, user, "makers_full")
    _option_or_422(length, NEWSLETTER_LENGTHS, "length")
    if length in NEWSLETTER_CREATOR_LENGTHS:
        plans.require_feature(db, user, "makers_full")
    clean = _clean_prompt(topic)
    updates_clean = " ".join((updates or "").split()).strip()[:400]
    require_budget(db, user, "text")
    words = {"short": "about 150", "medium": "about 300",
             "long": "about 500"}[length]
    tone_clause = ("galaxy-themed (stars and cosmic wonder, "
                   "still clear and useful)"
                   if tone == "galaxy" else tone)
    updates_clause = (
        f' True updates to include: "{updates_clean}".'
        if updates_clean else
        " No updates were given — leave [brackets] for news, "
        "dates, prices, and links.")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {tone_clause} newsletter draft ({words} "
        f"words) about: \"{clean}\".{updates_clause} Reply "
        "in exactly this shape: first line a short title, "
        "then 'Subject lines:' with 3 short lines starting "
        "'- ', then a greeting, then the issue (two or three "
        "short sections with clear headings), then a "
        "sign-off line. Only use details that were given — "
        "invent no news, dates, prices, or links. No extra "
        "commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="newsletter_draft",
        title=title_line or f"Newsletter — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"updates": updates_clean, "tone": tone,
              "length": length,
              "word_count": len(text.split()), "model": model,
              "status": "draft",
              "note": "Draft newsletter only — nothing was sent or published; check every fact and link (and fill the [brackets]) before you send it yourself."},
    )



# ----- interview / pros-cons / movie / agenda / pitch / icebreaker (build 21)
def generate_interview_prep(db, user, *, role, background="",
                            level="entry", count=5):
    """Interview Prep Maker: practice questions for a role.

    Practice only; meta says to answer from your own real
    experience — nothing is submitted anywhere."""
    maker = maker_or_422("interview_prep")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(level, INTERVIEW_LEVELS, "level")
    if level in INTERVIEW_CREATOR_LEVELS:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, INTERVIEW_MAX, INTERVIEW_STARTER_MAX, db, user)
    clean = _clean_prompt(role)
    bg_clean = " ".join((background or "").split()).strip()[:300]
    require_budget(db, user, "text")
    bg_clause = (
        f' The candidate background: "{bg_clean}".'
        if bg_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {level}-level practice interview "
        f"questions for this role: \"{clean}\".{bg_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the questions as numbered lines '1. ...?' "
        "each followed by a 'They are checking:' line (one "
        "short line on what the question really tests and how "
        "to structure an honest answer), then 'Tip:' with one "
        "line on practicing out loud. Only use details that "
        "were given — invent no experience, employers, or "
        "credentials for the candidate. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="interview_prep",
        title=title_line or f"Interview prep — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"background": bg_clean, "level": level,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Practice questions only — nothing was submitted; answer from your own real experience, never invented stories."},
    )


def generate_pros_cons(db, user, *, decision, context="",
                       style="balanced", count=3):
    """Pros + Cons Maker: both sides of a decision, clearly.

    A thinking aid only; meta says it is not financial,
    medical, or legal advice."""
    maker = maker_or_422("pros_cons")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, PROS_CONS_STYLES, "style")
    if style in PROS_CONS_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, PROS_CONS_MAX, PROS_CONS_STARTER_MAX, db, user)
    clean = _clean_prompt(decision)
    ctx_clean = " ".join((context or "").split()).strip()[:300]
    require_budget(db, user, "text")
    ctx_clause = (
        f' Context: "{ctx_clean}".' if ctx_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style} pros and cons list for this "
        f"decision: \"{clean}\".{ctx_clause} Reply in "
        "exactly this shape: first line a short title, then "
        "'Pros:' with "
        f"{count} short lines starting '- ', then 'Cons:' "
        f"with {count} short lines starting '- ', then "
        "'Questions to ask yourself:' with 2 short lines "
        "starting '- '. Be fair to both sides and concrete. "
        "Only use details that were given — invent no prices, "
        "statistics, or guarantees. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="pros_cons",
        title=title_line or f"Pros and cons — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"context": ctx_clean, "style": style,
              "count_requested": count,
              "item_count": sum(1 for ln in text.splitlines()
                                if ln.strip().startswith("- ")),
              "model": model, "status": "draft",
              "note": "A thinking aid only — this is not financial, medical, or legal advice; weigh it against your own situation and talk to a professional for big decisions."},
    )


def generate_movie_picker(db, user, *, mood, favorites="",
                          vibe="cozy", count=3):
    """Movie Night Picker: picks matched to a mood.

    Suggestions only; meta says rating and where to watch
    are not checked — verify them yourself."""
    maker = maker_or_422("movie_picker")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(vibe, MOVIE_VIBES, "vibe")
    if vibe in MOVIE_CREATOR_VIBES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, MOVIE_MAX, MOVIE_STARTER_MAX, db, user)
    clean = _clean_prompt(mood)
    fav_clean = " ".join((favorites or "").split()).strip()[:300]
    require_budget(db, user, "text")
    vibe_clause = ("galaxy-themed (space, stars, and cosmic "
                   "wonder)" if vibe == "galaxy" else vibe)
    fav_clause = (
        f' Movies they already love: "{fav_clean}".'
        if fav_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Suggest {count} {vibe_clause} movies for this "
        f"movie night: \"{clean}\".{fav_clause} Reply in "
        "exactly this shape: first line a short title, then "
        "the picks as numbered lines '1. Title (year) — one "
        "line on why it fits the mood', then 'Tip:' with one "
        "line on picking together. Suggest real, well-known "
        "movies only; if unsure of a year, leave it out "
        "instead of guessing. Make no claims about where a "
        "movie is streaming. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="movie_picker",
        title=title_line or f"Movie picks — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"favorites": fav_clean, "vibe": vibe,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Suggestions only — check the rating and where to watch yourself; availability was not checked and titles can be wrong."},
    )


def generate_meeting_agenda(db, user, *, meeting, goals="",
                            style="standard", count=5):
    """Meeting Agenda Maker: a timed agenda draft.

    Draft only — nothing is sent or scheduled anywhere;
    meta says so."""
    maker = maker_or_422("meeting_agenda")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, AGENDA_STYLES, "style")
    if style in AGENDA_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, AGENDA_MAX, AGENDA_STARTER_MAX, db, user)
    clean = _clean_prompt(meeting)
    goals_clean = " ".join((goals or "").split()).strip()[:300]
    require_budget(db, user, "text")
    goals_clause = (
        f' Goals and people: "{goals_clean}".'
        if goals_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style} meeting agenda with {count} items "
        f"for: \"{clean}\".{goals_clause} Reply in exactly "
        "this shape: first line a short title, then 'Goal:' "
        "with one line, then the items as numbered lines "
        "'1. Topic (10 min) — what to decide or share' with "
        "realistic minutes, then 'Tip:' with one line on "
        "ending on time with clear next steps. Only use "
        "details that were given — invent no attendees, "
        "dates, or decisions; use [brackets] where a name or "
        "date is needed. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="meeting_agenda",
        title=title_line or f"Agenda — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"goals": goals_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft agenda only — nothing was sent or scheduled; fill the [brackets] and share it yourself."},
    )


def generate_elevator_pitch(db, user, *, project, audience="",
                            style="bold", count=3):
    """Elevator Pitch Maker: short pitch options.

    Drafts only — nothing is published anywhere; meta says
    to check every claim before using one."""
    maker = maker_or_422("elevator_pitch")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, PITCH_STYLES, "style")
    if style in PITCH_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, PITCH_MAX, PITCH_STARTER_MAX, db, user)
    clean = _clean_prompt(project)
    aud_clean = " ".join((audience or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still clear and honest)"
                    if style == "galaxy" else style)
    aud_clause = (
        f' It is pitched to: "{aud_clean}".' if aud_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {style_clause} elevator pitch "
        f"options for: \"{clean}\".{aud_clause} Reply in "
        "exactly this shape: first line a short title, then "
        "the options as numbered lines '1. ...' (each two or "
        "three sentences you could say in about 30 seconds: "
        "the problem, what it is, and why it matters), then "
        "'Tip:' with one line on practicing it out loud. "
        "Only use details that were given — invent no "
        "numbers, users, awards, or revenue. No extra "
        "commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="elevator_pitch",
        title=title_line or f"Pitch — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": aud_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft pitches only — nothing was published; check every claim is true before you say one out loud."},
    )


def generate_icebreaker(db, user, *, group, setting="",
                        tone="fun", count=5):
    """Icebreaker Questions Maker: questions for a group.

    Drafts only; meta says to keep it kind and let anyone
    pass on a question."""
    maker = maker_or_422("icebreaker")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(tone, ICEBREAKER_TONES, "tone")
    if tone in ICEBREAKER_CREATOR_TONES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, ICEBREAKER_MAX, ICEBREAKER_STARTER_MAX, db, user)
    clean = _clean_prompt(group)
    set_clean = " ".join((setting or "").split()).strip()[:200]
    require_budget(db, user, "text")
    tone_clause = ("galaxy-themed (stars, planets, and cosmic "
                   "wonder, still easy to answer)"
                   if tone == "galaxy" else tone)
    set_clause = (
        f' Setting: "{set_clean}".' if set_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {tone_clause} icebreaker questions "
        f"for: \"{clean}\".{set_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "questions as numbered lines '1. ...?' (easy to "
        "answer in under a minute, varied, nothing too "
        "personal), then 'Tip:' with one line on going first "
        "yourself. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="icebreaker",
        title=title_line or f"Icebreakers — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"setting": set_clean, "tone": tone,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft questions only — keep it kind, go first yourself, and let anyone pass on a question."},
    )

# ----- book / study / date / hunt / spell / ad copy (build 22)
def generate_book_picker(db, user, *, mood, favorites="",
                         vibe="cozy", count=3):
    """Book Picker: picks matched to a mood.

    Suggestions only; meta says content notes and where to
    get a book are not checked — verify them yourself."""
    maker = maker_or_422("book_picker")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(vibe, BOOK_VIBES, "vibe")
    if vibe in BOOK_CREATOR_VIBES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, BOOK_MAX, BOOK_STARTER_MAX, db, user)
    clean = _clean_prompt(mood)
    fav_clean = " ".join((favorites or "").split()).strip()[:300]
    require_budget(db, user, "text")
    vibe_clause = ("galaxy-themed (space, stars, and cosmic "
                   "wonder)" if vibe == "galaxy" else vibe)
    fav_clause = (
        f' Books they already love: "{fav_clean}".'
        if fav_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Suggest {count} {vibe_clause} books for this "
        f"reading mood: \"{clean}\".{fav_clause} Reply in "
        "exactly this shape: first line a short title, then "
        "the picks as numbered lines '1. Title by Author — "
        "one line on why it fits the mood', then 'Tip:' "
        "with one line on choosing together. Suggest real, "
        "well-known books only; if unsure of an author, "
        "leave the author out instead of guessing. Make no "
        "claims about price or availability. No extra "
        "commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="book_picker",
        title=title_line or f"Book picks — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"favorites": fav_clean, "vibe": vibe,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Suggestions only — check content notes and where to get a book yourself; availability was not checked and titles can be wrong."},
    )


def generate_study_plan(db, user, *, topic, materials="",
                        pace="gentle", count=5):
    """Study Plan Maker: a session-by-session study plan.

    A study aid only; meta says to check it against your
    course material and real deadlines."""
    maker = maker_or_422("study_plan")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(pace, STUDY_PACES, "pace")
    if pace in STUDY_CREATOR_PACES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, STUDY_MAX, STUDY_STARTER_MAX, db, user)
    clean = _clean_prompt(topic)
    mat_clean = " ".join((materials or "").split()).strip()[:300]
    require_budget(db, user, "text")
    mat_clause = (
        f' Materials and deadline: "{mat_clean}".'
        if mat_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {pace} study plan with {count} sessions "
        f"for: \"{clean}\".{mat_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "sessions as numbered lines '1. Session focus "
        "(about 30 min) — what to learn, one practice "
        "task, and a quick self-check', building from "
        "basics to review, then 'Tip:' with one line on "
        "breaks and sleep. Only use details that were "
        "given — invent no exam dates, grades, or course "
        "requirements; use [brackets] where a date is "
        "needed. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="study_plan",
        title=title_line or f"Study plan — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"materials": mat_clean, "pace": pace,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "A study aid only — check the plan against your course material and real deadlines, take breaks, and adjust it to how you learn."},
    )


def generate_date_ideas(db, user, *, occasion, details="",
                        style="cozy", count=3):
    """Date Ideas Maker: ideas for an occasion.

    Suggestions only; meta says opening hours, prices, and
    booking are not checked — verify them yourself."""
    maker = maker_or_422("date_ideas")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, DATE_STYLES, "style")
    if style in DATE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, DATE_MAX, DATE_STARTER_MAX, db, user)
    clean = _clean_prompt(occasion)
    det_clean = " ".join((details or "").split()).strip()[:300]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, planets, and cosmic "
                    "wonder, still simple to do)"
                    if style == "galaxy" else style)
    det_clause = (
        f' Details: "{det_clean}".' if det_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Suggest {count} {style_clause} date ideas for: "
        f"\"{clean}\".{det_clause} Reply in exactly this "
        "shape: first line a short title, then the ideas "
        "as numbered lines '1. Idea — one line on what "
        "you do and why it is sweet', varied in cost and "
        "energy, then 'Tip:' with one line on asking what "
        "they would enjoy. Only use details that were "
        "given — invent no venues, prices, opening hours, "
        "or availability. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="date_ideas",
        title=title_line or f"Date ideas — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"details": det_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Suggestions only — check opening hours, prices, and booking yourself, and respect your budget and each other's comfort."},
    )


def generate_scavenger_hunt(db, user, *, setting, group="",
                            style="classic", count=5):
    """Scavenger Hunt Maker: clues plus an answer key.

    Draft only; meta says to stay in safe, allowed areas —
    no trespassing and take nothing that is not yours."""
    maker = maker_or_422("scavenger_hunt")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, HUNT_STYLES, "style")
    if style in HUNT_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, HUNT_MAX, HUNT_STARTER_MAX, db, user)
    clean = _clean_prompt(setting)
    grp_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, planets, and cosmic "
                    "wonder, still findable in the setting)"
                    if style == "galaxy" else style)
    grp_clause = (
        f' Who is playing: "{grp_clean}".' if grp_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style_clause} scavenger hunt with "
        f"{count} clues for this setting: \"{clean}\"."
        f"{grp_clause} Reply in exactly this shape: first "
        "line a short title, then the clues as numbered "
        "lines '1. Clue ...' (each points to something "
        "safe and ordinary to find or photograph in the "
        "setting, without giving the answer away), then "
        "'Answer key:' with the same number of numbered "
        "lines naming what each clue points to, then "
        "'Tip:' with one line on boundaries and time. "
        "Nothing dangerous, nothing on private property, "
        "nothing to take or move. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="scavenger_hunt",
        title=title_line or f"Scavenger hunt — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": grp_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(
                  text, ("answer key", "tip")),
              "model": model, "status": "draft",
              "note": "Draft hunt only — stay in safe, allowed areas, no trespassing, take nothing that is not yours, and supervise kids."},
    )


def generate_magic_spell(db, user, *, character, effect="",
                         school="fire", count=3):
    """Magic Spell Maker: fictional spells for a character.

    For stories and games only; meta says the spells are
    fictional and nothing real was cast or taught."""
    maker = maker_or_422("magic_spell")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(school, SPELL_SCHOOLS, "school")
    if school in SPELL_CREATOR_SCHOOLS:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, SPELL_MAX, SPELL_STARTER_MAX, db, user)
    clean = _clean_prompt(character)
    eff_clean = " ".join((effect or "").split()).strip()[:200]
    require_budget(db, user, "text")
    school_clause = ("cosmic (stars, orbits, and nebula light)"
                     if school == "cosmic" else school)
    eff_clause = (
        f' The magic should: "{eff_clean}".' if eff_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Invent {count} fictional {school_clause} magic "
        f"spells for: \"{clean}\".{eff_clause} Reply in "
        "exactly this shape: first line a short title, "
        "then the spells as numbered lines '1. Spell "
        "Name — incantation in quotes, what it does, and "
        "its cost or limit', each spell different in "
        "power and use, then 'Tip:' with one line on "
        "giving every spell a weakness. These are "
        "invented story spells with invented words — no "
        "real rituals or instructions. No extra "
        "commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="magic_spell",
        title=title_line or f"Spells — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"effect": eff_clean, "school": school,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Fictional spells for stories and games only — invented names and words, nothing real was cast or taught."},
    )


def generate_ad_copy(db, user, *, product, audience="",
                     tone="bold", count=3):
    """Ad Copy Maker: headline + copy + call to action.

    Drafts only — nothing is published anywhere; meta says
    to check every claim and follow the ad rules."""
    maker = maker_or_422("ad_copy")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(tone, AD_TONES, "tone")
    if tone in AD_CREATOR_TONES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, AD_MAX, AD_STARTER_MAX, db, user)
    clean = _clean_prompt(product)
    aud_clean = " ".join((audience or "").split()).strip()[:200]
    require_budget(db, user, "text")
    tone_clause = ("galaxy-themed (stars, orbits, and cosmic "
                   "wonder, still clear and honest)"
                   if tone == "galaxy" else tone)
    aud_clause = (
        f' It is for: "{aud_clean}".' if aud_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {tone_clause} ad copy options "
        f"for: \"{clean}\".{aud_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "options as numbered lines '1. Headline — two "
        "short sentences of copy, then a call to action "
        "in brackets like [Shop now]', each option a "
        "different angle, then 'Tip:' with one line on "
        "testing one option at a time. Only use details "
        "that were given — invent no prices, discounts, "
        "statistics, reviews, or guarantees; use "
        "[brackets] where a true detail is needed. No "
        "extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="ad_copy",
        title=title_line or f"Ad copy — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": aud_clean, "tone": tone,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft ad copy only — nothing was published; check every claim and price is true and follow the platform ad rules before you run one."},
    )


# ----- item / video / podcast / journal / lesson / quest (build 23)
def generate_magic_item(db, user, *, character, power="",
                        rarity="rare", count=3):
    """Magic Item Maker: fictional items for a character/world.

    For stories and games only; meta says the items are
    fictional and nothing real was made or enchanted."""
    maker = maker_or_422("magic_item")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(rarity, ITEM_RARITIES, "rarity")
    if rarity in ITEM_CREATOR_RARITIES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, ITEM_MAX, ITEM_STARTER_MAX, db, user)
    clean = _clean_prompt(character)
    pow_clean = " ".join((power or "").split()).strip()[:200]
    require_budget(db, user, "text")
    pow_clause = (
        f' The items should help with: "{pow_clean}".'
        if pow_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Invent {count} fictional {rarity} magic items "
        f"for: \"{clean}\".{pow_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "items as numbered lines '1. Item Name — what it "
        "looks like, what it does, and its cost or limit', "
        "each item different in power and use, then 'Tip:' "
        "with one line on giving every item a drawback. "
        "These are invented story items — no real rituals "
        "or instructions. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="magic_item",
        title=title_line or f"Magic items — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"power": pow_clean, "rarity": rarity,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Fictional magic items for stories and games only — invented names and powers, nothing real was made or enchanted."},
    )


def generate_video_script(db, user, *, topic, audience="",
                          format="tutorial", count=5):
    """Video Script Maker: a section-by-section script draft.

    Drafts only — nothing is posted anywhere; meta says to
    check every claim and follow the platform rules."""
    maker = maker_or_422("video_script")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(format, VIDEO_FORMATS, "format")
    if format in VIDEO_CREATOR_FORMATS:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, VIDEO_MAX, VIDEO_STARTER_MAX, db, user)
    clean = _clean_prompt(topic)
    aud_clean = " ".join((audience or "").split()).strip()[:200]
    require_budget(db, user, "text")
    fmt_clause = ("galaxy-themed (stars, orbits, and cosmic "
                  "wonder, still clear and honest)"
                  if format == "galaxy" else format)
    aud_clause = (
        f' It is for: "{aud_clean}".' if aud_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {fmt_clause} video script with {count} "
        f"sections about: \"{clean}\".{aud_clause} Reply "
        "in exactly this shape: first line a short title, "
        "then the sections as numbered lines '1. Section "
        "name (about 30 seconds) — what to say on camera "
        "and what to show', starting with a hook and "
        "ending with a call to action, then 'Tip:' with "
        "one line on filming it. Only use details that "
        "were given — invent no prices, statistics, "
        "reviews, or guarantees; use [brackets] where a "
        "true detail is needed. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="video_script",
        title=title_line or f"Video script — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": aud_clean, "format": format,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft video script only — nothing was posted; check every claim is true and follow the platform rules before you film or publish."},
    )


def generate_podcast_outline(db, user, *, topic, audience="",
                             style="interview", count=5):
    """Podcast Outline Maker: segments + questions draft.

    Drafts only — nothing is recorded or published; meta
    says to check facts and get guest permission first."""
    maker = maker_or_422("podcast_outline")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, PODCAST_STYLES, "style")
    if style in PODCAST_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, PODCAST_MAX, PODCAST_STARTER_MAX, db, user)
    clean = _clean_prompt(topic)
    aud_clean = " ".join((audience or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still clear and warm)"
                    if style == "galaxy" else style)
    aud_clause = (
        f' It is for: "{aud_clean}".' if aud_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style_clause} podcast episode outline "
        f"with {count} segments about: \"{clean}\"."
        f"{aud_clause} Reply in exactly this shape: first "
        "line a short title, then the segments as numbered "
        "lines '1. Segment name (about 5 minutes) — what "
        "to cover and one good question to ask', starting "
        "with an intro hook and ending with a wrap-up, "
        "then 'Tip:' with one line on recording it. Only "
        "use details that were given — invent no guests, "
        "quotes, statistics, or sponsors; use [brackets] "
        "where a true detail is needed. No extra "
        "commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="podcast_outline",
        title=title_line or f"Podcast outline — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": aud_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft podcast outline only — nothing was recorded or published; check every fact and get guest permission before you record."},
    )


def generate_journal_prompts(db, user, *, theme, focus="",
                             style="reflective", count=5):
    """Journal Prompts Maker: writing starters for a theme.

    Reflection only; meta says the prompts are not therapy
    or medical advice."""
    maker = maker_or_422("journal_prompts")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, JOURNAL_STYLES, "style")
    if style in JOURNAL_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, JOURNAL_MAX, JOURNAL_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    foc_clean = " ".join((focus or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, planets, and cosmic "
                    "wonder, still personal and easy to start)"
                    if style == "galaxy" else style)
    foc_clause = (
        f' Focus on: "{foc_clean}".' if foc_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {style_clause} journal prompts "
        f"about: \"{clean}\".{foc_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "prompts as numbered lines '1. Prompt ...?' "
        "(open-ended, varied, easy to start in five "
        "minutes), then 'Tip:' with one line on picking "
        "one prompt a day. Keep them gentle and "
        "non-judgmental. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="journal_prompts",
        title=title_line or f"Journal prompts — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"focus": foc_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Journal prompts only — writing starters for reflection, not therapy or medical advice; talk to a trusted person or professional if you need support."},
    )


def generate_lesson_plan(db, user, *, subject, learners="",
                         style="practical", count=5):
    """Lesson Plan Maker: timed activities for a subject.

    A teaching aid only; meta says to check it against
    your curriculum and your learners' needs."""
    maker = maker_or_422("lesson_plan")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, LESSON_STYLES, "style")
    if style in LESSON_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, LESSON_MAX, LESSON_STARTER_MAX, db, user)
    clean = _clean_prompt(subject)
    lrn_clean = " ".join((learners or "").split()).strip()[:200]
    require_budget(db, user, "text")
    lrn_clause = (
        f' Learners: "{lrn_clean}".' if lrn_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style} lesson plan with {count} "
        f"activities for: \"{clean}\".{lrn_clause} Reply "
        "in exactly this shape: first line a short title, "
        "then the activities as numbered lines '1. "
        "Activity name (about 10 minutes) — what the "
        "teacher does, what learners do, and a quick "
        "check for understanding', building from warm-up "
        "to wrap-up, then 'Tip:' with one line on "
        "adapting it. Only use details that were given — "
        "invent no curriculum codes, grades, or school "
        "requirements; use [brackets] where a detail is "
        "needed. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="lesson_plan",
        title=title_line or f"Lesson plan — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"learners": lrn_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "A teaching aid only — check the plan against your curriculum and your learners' needs, and adapt timing and materials yourself."},
    )


def generate_quest_maker(db, user, *, hero, world="",
                         style="adventure", count=3):
    """Quest Maker: fictional quests for a hero and world.

    For stories and games only; meta says the quests are
    fictional and nothing real was started."""
    maker = maker_or_422("quest_maker")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, QUEST_STYLES, "style")
    if style in QUEST_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, QUEST_MAX, QUEST_STARTER_MAX, db, user)
    clean = _clean_prompt(hero)
    wld_clean = " ".join((world or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, planets, and cosmic "
                    "wonder)" if style == "galaxy" else style)
    wld_clause = (
        f' The world: "{wld_clean}".' if wld_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Invent {count} fictional {style_clause} quests "
        f"for: \"{clean}\".{wld_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "quests as numbered lines '1. Quest Name — the "
        "goal, one twist along the way, and the reward', "
        "each quest different in stakes and setting, then "
        "'Tip:' with one line on linking the quests into "
        "one adventure. These are invented story quests — "
        "nothing dangerous or real. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="quest_maker",
        title=title_line or f"Quests — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"world": wld_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Fictional quests for stories and games only — invented goals and rewards, nothing real was started."},
    )


# ----- press / debate / vows / garden / comic script / vocab (build 24)
def generate_press_release(db, user, *, announcement, audience="",
                           tone="formal", count=3):
    """Press Release Maker: announcement draft paragraphs.

    Drafts only — nothing is sent or published anywhere; meta
    says to check every fact before you share it."""
    maker = maker_or_422("press_release")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(tone, PRESS_TONES, "tone")
    if tone in PRESS_CREATOR_TONES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, PRESS_MAX, PRESS_STARTER_MAX, db, user)
    clean = _clean_prompt(announcement)
    aud_clean = " ".join((audience or "").split()).strip()[:200]
    require_budget(db, user, "text")
    tone_clause = ("galaxy-themed (stars, orbits, and cosmic "
                   "wonder, still clear and honest)"
                   if tone == "galaxy" else tone)
    aud_clause = (
        f' It is for: "{aud_clean}".' if aud_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {tone_clause} press release with {count} "
        f"paragraphs about: \"{clean}\".{aud_clause} Reply "
        "in exactly this shape: first line a short headline "
        "title, then the paragraphs as numbered lines '1. "
        "Paragraph text', starting with the news and ending "
        "with how to learn more, then 'Tip:' with one line "
        "on checking it before sending. Only use details "
        "that were given — invent no dates, prices, "
        "statistics, quotes, or endorsements; use [brackets] "
        "where a true detail is needed. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="press_release",
        title=title_line or f"Press release — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": aud_clean, "tone": tone,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft press release only — nothing was sent or published; check every fact, date, and quote is true before you share it."},
    )


def generate_debate_prep(db, user, *, topic, position="",
                         style="balanced", count=5):
    """Debate Prep Maker: points + rebuttals to practice.

    A practice aid only; meta says to check every fact and
    keep the debate respectful."""
    maker = maker_or_422("debate_prep")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, DEBATE_STYLES, "style")
    if style in DEBATE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, DEBATE_MAX, DEBATE_STARTER_MAX, db, user)
    clean = _clean_prompt(topic)
    pos_clean = " ".join((position or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, planets, and cosmic "
                    "wonder, still clear and fair)"
                    if style == "galaxy" else style)
    pos_clause = (
        f' The position to prepare: "{pos_clean}".'
        if pos_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Prepare {count} {style_clause} debate points "
        f"about: \"{clean}\".{pos_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "points as numbered lines '1. Point — why it "
        "matters, plus one likely counterargument and a "
        "calm reply to it', then 'Tip:' with one line on "
        "practicing out loud. Invent no statistics, quotes, "
        "or studies; use [brackets] where a checked fact is "
        "needed. Keep it respectful — argue ideas, never "
        "people. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="debate_prep",
        title=title_line or f"Debate prep — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"position": pos_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Debate practice aid only — check every fact yourself before you use a point, and keep it respectful."},
    )


def generate_wedding_vows(db, user, *, couple, story="",
                          style="romantic", count=3):
    """Wedding Vows Maker: vow options from the couple's story.

    Drafts only; meta says to make them your own and only
    promise what you mean."""
    maker = maker_or_422("wedding_vows")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, VOWS_STYLES, "style")
    if style in VOWS_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, VOWS_MAX, VOWS_STARTER_MAX, db, user)
    clean = _clean_prompt(couple)
    story_clean = " ".join((story or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still warm and personal)"
                    if style == "galaxy" else style)
    story_clause = (
        f' Their story: "{story_clean}".' if story_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {style_clause} wedding vow options "
        f"for: \"{clean}\".{story_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "options as numbered lines '1. Vow text (three to "
        "five heartfelt sentences, spoken to the partner)', "
        "each option a different feeling, then 'Tip:' with "
        "one line on reading them aloud. Only use details "
        "that were given — invent no names, dates, or "
        "memories; use [brackets] where a true detail is "
        "needed. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="wedding_vows",
        title=title_line or f"Wedding vows — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"story": story_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft wedding vows only — make them your own, check every detail is true, and only promise what you mean."},
    )


def generate_garden_plan(db, user, *, space, climate="",
                         style="vegetables", count=5):
    """Garden Plan Maker: what to plant in a space.

    Ideas only — nothing is ordered; meta says to check
    your local climate, season, and plant safety."""
    maker = maker_or_422("garden_plan")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, GARDEN_STYLES, "style")
    if style in GARDEN_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, GARDEN_MAX, GARDEN_STARTER_MAX, db, user)
    clean = _clean_prompt(space)
    cli_clean = " ".join((climate or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (star-shaped beds and cosmic "
                    "colors, still practical to grow)"
                    if style == "galaxy" else style)
    cli_clause = (
        f' Climate and season: "{cli_clean}".' if cli_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Make a {style_clause} garden plan with {count} "
        f"plants for: \"{clean}\".{cli_clause} Reply in "
        "exactly this shape: first line a short title, then "
        "the plants as numbered lines '1. Plant name — "
        "where it goes, sun and water it needs, and when "
        "to plant it', then 'Tip:' with one line on "
        "starting small. Do not promise harvests or dates; "
        "note where local frost dates must be checked. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="garden_plan",
        title=title_line or f"Garden plan — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"climate": cli_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Garden ideas only — nothing was ordered; check your local climate, frost dates, and plant safety for kids and pets before you plant."},
    )


def generate_comic_script(db, user, *, story, world="",
                          style="adventure", count=5):
    """Comic Script Maker: panel-by-panel script draft.

    For stories and comics only; meta says the script is
    fictional and nothing was drawn or published."""
    maker = maker_or_422("comic_script")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, COMIC_SCRIPT_STYLES, "style")
    if style in COMIC_SCRIPT_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, COMIC_SCRIPT_MAX, COMIC_SCRIPT_STARTER_MAX, db, user)
    clean = _clean_prompt(story)
    wld_clean = " ".join((world or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, planets, and cosmic "
                    "wonder)" if style == "galaxy" else style)
    wld_clause = (
        f' The world: "{wld_clean}".' if wld_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style_clause} comic script with {count} "
        f"panels for: \"{clean}\".{wld_clause} Reply in "
        "exactly this shape: first line a short title, then "
        "the panels as numbered lines '1. Panel art note — "
        "caption in [brackets] and dialogue in quotes', "
        "building to a final-panel twist or cliffhanger, "
        "then 'Tip:' with one line on drawing or generating "
        "the page. These are invented story panels — "
        "nothing dangerous or real. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="comic_script",
        title=title_line or f"Comic script — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"world": wld_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Fictional comic script draft only — invented panels and dialogue, nothing was drawn or published."},
    )


def generate_vocabulary_builder(db, user, *, subject, focus="",
                                style="everyday", count=5):
    """Vocabulary Builder: words, meanings, example sentences.

    A study aid only; meta says to check meanings in a
    dictionary before relying on them."""
    maker = maker_or_422("vocabulary_builder")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, VOCAB_STYLES, "style")
    if style in VOCAB_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, VOCAB_MAX, VOCAB_STARTER_MAX, db, user)
    clean = _clean_prompt(subject)
    foc_clean = " ".join((focus or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (star and space words woven "
                    "in, still clear and useful)"
                    if style == "galaxy" else style)
    foc_clause = (
        f' Focus on: "{foc_clean}".' if foc_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Teach {count} {style_clause} vocabulary words "
        f"about: \"{clean}\".{foc_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "words as numbered lines '1. Word — what it means, "
        "then an example sentence using it', each word "
        "different and useful, then 'Tip:' with one line "
        "on practicing them. Use real words with accurate "
        "meanings; if unsure of a meaning, pick a word you "
        "are sure of. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="vocabulary_builder",
        title=title_line or f"Vocabulary — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"focus": foc_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Vocabulary study aid only — check meanings and spellings in a dictionary before you rely on them."},
    )


# ----- grant / book club / pet care / puzzle / twister / capsule (build 25)
def generate_grant_proposal(db, user, *, project, funder="",
                            style="community", count=3):
    """Grant Proposal Maker: proposal section draft.

    Drafts only — nothing is submitted anywhere; meta says
    to check eligibility, deadlines, and every fact."""
    maker = maker_or_422("grant_proposal")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, GRANT_STYLES, "style")
    if style in GRANT_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, GRANT_MAX, GRANT_STARTER_MAX, db, user)
    clean = _clean_prompt(project)
    fun_clean = " ".join((funder or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still clear and honest)"
                    if style == "galaxy" else style)
    fun_clause = (
        f' The funder it is for: "{fun_clean}".' if fun_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style_clause} grant proposal draft with "
        f"{count} sections for: \"{clean}\".{fun_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the sections as numbered lines '1. "
        "Section name — what to write there, with one "
        "example sentence', covering the need, the plan, "
        "and the impact, then 'Tip:' with one line on "
        "checking the funder's rules. Only use details "
        "that were given — invent no budgets, statistics, "
        "dates, or eligibility claims; use [brackets] "
        "where a true detail is needed. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="grant_proposal",
        title=title_line or f"Grant proposal — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"funder": fun_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Draft grant proposal only — nothing was submitted; check eligibility, deadlines, and every fact and figure before you apply."},
    )


def generate_book_club(db, user, *, book, group="",
                       style="discussion", count=5):
    """Book Club Maker: discussion questions for a book.

    A discussion draft only; meta warns about spoilers
    and says to check book details yourself."""
    maker = maker_or_422("book_club")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, BOOK_CLUB_STYLES, "style")
    if style in BOOK_CLUB_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, BOOK_CLUB_MAX, BOOK_CLUB_STARTER_MAX, db, user)
    clean = _clean_prompt(book)
    grp_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, planets, and cosmic "
                    "wonder, still thoughtful)"
                    if style == "galaxy" else style)
    grp_clause = (
        f' The group: "{grp_clean}".' if grp_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {style_clause} book club discussion "
        f"questions about: \"{clean}\".{grp_clause} Reply "
        "in exactly this shape: first line a short title, "
        "then the questions as numbered lines '1. Question "
        "— one sentence on what to listen for in answers', "
        "mixing characters, themes, and personal reactions, "
        "then 'Tip:' with one line on running the "
        "discussion. Invent no quotes, page numbers, or "
        "plot details you are unsure of — keep questions "
        "open enough to fit the book as described. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="book_club",
        title=title_line or f"Book club — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": grp_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Book club discussion draft only — questions may contain spoilers, so share them after reading; check book details yourself."},
    )


def generate_pet_care_plan(db, user, *, pet, needs="",
                           style="daily", count=5):
    """Pet Care Plan Maker: a care routine for a pet.

    General care ideas only; meta says it is not vet
    advice and to check with a vet for health needs."""
    maker = maker_or_422("pet_care_plan")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, PET_CARE_STYLES, "style")
    if style in PET_CARE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, PET_CARE_MAX, PET_CARE_STARTER_MAX, db, user)
    clean = _clean_prompt(pet)
    need_clean = " ".join((needs or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (star walks and cosmic "
                    "playtime names, still practical care)"
                    if style == "galaxy" else style)
    need_clause = (
        f' Special needs to plan around: "{need_clean}".'
        if need_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Make a {style_clause} pet care plan with {count} "
        f"care tasks for: \"{clean}\".{need_clause} Reply "
        "in exactly this shape: first line a short title, "
        "then the tasks as numbered lines '1. Task — when "
        "to do it and how long it takes', covering food, "
        "water, exercise, play, grooming, and rest, then "
        "'Tip:' with one line on keeping the routine. "
        "General care only — give no medicine, dosage, or "
        "diagnosis advice, and note where a vet should be "
        "asked. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="pet_care_plan",
        title=title_line or f"Pet care plan — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"needs": need_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "General pet care ideas only — this is not vet advice; ask a vet about health, food amounts, and any medicine."},
    )


def generate_puzzle_maker(db, user, *, theme, audience="",
                          style="word", count=5):
    """Puzzle Maker: word/logic puzzles with answers.

    For fun and practice; meta says to check every
    answer before sharing the puzzles."""
    maker = maker_or_422("puzzle_maker")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, PUZZLE_STYLES, "style")
    if style in PUZZLE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, PUZZLE_MAX, PUZZLE_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    aud_clean = " ".join((audience or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, planets, and cosmic "
                    "wonder)" if style == "galaxy" else style)
    aud_clause = (
        f' They are for: "{aud_clean}".' if aud_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Create {count} {style_clause} puzzles about: "
        f"\"{clean}\".{aud_clause} Reply in exactly this "
        "shape: first line a short title, then the puzzles "
        "as numbered lines '1. Puzzle question or clue "
        "(Answer: the answer)', each puzzle different and "
        "solvable from the clue alone, then 'Tip:' with "
        "one line on hiding the answers when you share "
        "them. Double-check each answer is correct before "
        "you write it. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="puzzle_maker",
        title=title_line or f"Puzzles — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": aud_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Puzzle draft only — check every answer yourself before you share them, and hide the answers from solvers."},
    )


def generate_tongue_twister(db, user, *, theme, audience="",
                            style="silly", count=5):
    """Tongue Twister Maker: clean practice lines.

    For speech practice and fun; meta says to start
    slowly and keep it kind."""
    maker = maker_or_422("tongue_twister")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, TONGUE_STYLES, "style")
    if style in TONGUE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, TONGUE_MAX, TONGUE_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    aud_clean = " ".join((audience or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, planets, and cosmic "
                    "wonder, still easy to say slowly)"
                    if style == "galaxy" else style)
    aud_clause = (
        f' They are for: "{aud_clean}".' if aud_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {style_clause} tongue twisters "
        f"about: \"{clean}\".{aud_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "twisters as numbered lines '1. Twister sentence "
        "— the tricky sound to listen for', each one "
        "different, clean, and kind, getting a little "
        "harder as they go, then 'Tip:' with one line on "
        "practicing slowly first. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="tongue_twister",
        title=title_line or f"Tongue twisters — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": aud_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Tongue twister practice lines only — start slowly, speed up gently, and keep it kind and fun."},
    )


def generate_time_capsule(db, user, *, occasion, memories="",
                          style="heartfelt", count=5):
    """Time Capsule Maker: item list + letter prompts.

    A draft list only; meta says nothing was stored or
    sealed and to keep keepsakes safe and dry."""
    maker = maker_or_422("time_capsule")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, CAPSULE_STYLES, "style")
    if style in CAPSULE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, CAPSULE_MAX, CAPSULE_STARTER_MAX, db, user)
    clean = _clean_prompt(occasion)
    mem_clean = " ".join((memories or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still warm and personal)"
                    if style == "galaxy" else style)
    mem_clause = (
        f' Memories to include: "{mem_clean}".'
        if mem_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Plan a {style_clause} time capsule with {count} "
        f"items for: \"{clean}\".{mem_clause} Reply in "
        "exactly this shape: first line a short title, "
        "then the items as numbered lines '1. Item — why "
        "it belongs in the capsule and what to write "
        "about it in a letter to the future', mixing "
        "photos, notes, and small keepsakes, then 'Tip:' "
        "with one line on storing it somewhere safe and "
        "dry. Only use details that were given — invent "
        "no names or dates. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="time_capsule",
        title=title_line or f"Time capsule — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"memories": mem_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Time capsule draft list only — nothing was stored or sealed; keep keepsakes safe, dry, and somewhere you will remember."},
    )


# ----- bucket / meditation / trick / board / hashtag / fundraiser (build 26)
def generate_bucket_list(db, user, *, dream, timeframe="",
                         style="adventure", count=5):
    """Bucket List Maker: dream ideas with first steps.

    A draft only; meta says nothing was booked and to
    check safety, costs, seasons, and availability."""
    maker = maker_or_422("bucket_list")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, BUCKET_STYLES, "style")
    if style in BUCKET_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, BUCKET_MAX, BUCKET_STARTER_MAX, db, user)
    clean = _clean_prompt(dream)
    time_clean = " ".join((timeframe or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still doable in real life)"
                    if style == "galaxy" else style)
    time_clause = (
        f' The timeframe: "{time_clean}".' if time_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Make a {style_clause} bucket list with {count} "
        f"ideas for: \"{clean}\".{time_clause} Reply in "
        "exactly this shape: first line a short title, "
        "then the ideas as numbered lines '1. Idea — why "
        "it is worth doing and one small first step', "
        "mixing big dreams with easy wins, then 'Tip:' "
        "with one line on picking the first one. Keep "
        "every idea safe and legal; invent no prices, "
        "dates, or bookings. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="bucket_list",
        title=title_line or f"Bucket list — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"timeframe": time_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Bucket list draft only — nothing was booked; check safety, costs, seasons, and availability yourself before you go."},
    )


def generate_meditation(db, user, *, focus, setting="",
                        style="calm", count=5):
    """Guided Meditation Maker: a relaxation script.

    For relaxation only; meta says it is not medical
    care or therapy and never to use it while driving."""
    maker = maker_or_422("meditation")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, MEDITATION_STYLES, "style")
    if style in MEDITATION_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, MEDITATION_MAX, MEDITATION_STARTER_MAX, db, user)
    clean = _clean_prompt(focus)
    set_clean = " ".join((setting or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (drifting among stars and "
                    "quiet nebula light, still gentle)"
                    if style == "galaxy" else style)
    set_clause = (
        f' The setting: "{set_clean}".' if set_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style_clause} guided meditation script "
        f"with {count} steps to focus on: \"{clean}\"."
        f"{set_clause} Reply in exactly this shape: first "
        "line a short title, then the steps as numbered "
        "lines '1. Step name — what to notice, breathe, "
        "and imagine, in gentle second-person words', "
        "then 'Tip:' with one line on ending the session "
        "slowly. Make no medical claims and give no "
        "diagnosis or treatment advice. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="meditation",
        title=title_line or f"Meditation — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"setting": set_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Guided meditation script for relaxation only — not medical care or therapy; stop if you feel uncomfortable and never use it while driving."},
    )


def generate_magic_trick(db, user, *, theme, audience="",
                         style="closeup", count=5):
    """Magic Trick Maker: safe tricks with secret moves.

    For practice and fun; meta says to practice with
    safe props and never cheat or scare anyone."""
    maker = maker_or_422("magic_trick")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, TRICK_STYLES, "style")
    if style in TRICK_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, TRICK_MAX, TRICK_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    aud_clean = " ".join((audience or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, glowing orbs, and "
                    "cosmic wonder, still safe and simple)"
                    if style == "galaxy" else style)
    aud_clause = (
        f' They are for: "{aud_clean}".' if aud_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Create {count} {style_clause} magic tricks "
        f"about: \"{clean}\".{aud_clause} Reply in "
        "exactly this shape: first line a short title, "
        "then the tricks as numbered lines '1. Trick "
        "name — props you need, the secret move in plain "
        "steps, and what to say while you perform', each "
        "trick different, then 'Tip:' with one line on "
        "practicing in a mirror. Safe everyday props "
        "only — no fire, sharp objects, animals, "
        "dangerous stunts, or cheating at games. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="magic_trick",
        title=title_line or f"Magic tricks — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": aud_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Magic trick draft only — practice with safe props first, keep secrets kind, and never use tricks to cheat or scare anyone."},
    )


def generate_board_game(db, user, *, theme, players="",
                        style="family", count=5):
    """Board Game Maker: draft rules for a new game.

    A draft only; meta says to playtest it and adjust
    the rules for balance and age safety."""
    maker = maker_or_422("board_game")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, BOARD_STYLES, "style")
    if style in BOARD_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, BOARD_MAX, BOARD_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    play_clean = " ".join((players or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (planets, star routes, and "
                    "cosmic wonder, still easy to learn)"
                    if style == "galaxy" else style)
    play_clause = (
        f' The players: "{play_clean}".' if play_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Design a {style_clause} board game about: "
        f"\"{clean}\" with {count} game elements."
        f"{play_clause} Reply in exactly this shape: "
        "first line a short title, then the elements as "
        "numbered lines '1. Element — how it works in "
        "play', covering the goal, setup, taking turns, "
        "special spaces or cards, and how someone wins, "
        "then 'Tip:' with one line on playtesting it. "
        "Use simple pieces people can make at home; copy "
        "no existing game's name or rules. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="board_game",
        title=title_line or f"Board game — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"players": play_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Board game draft only — playtest it and adjust the rules for balance and age safety before you build or share it."},
    )


def generate_hashtag_gen(db, user, *, topic, platform="",
                         style="fun", count=5):
    """Hashtag Maker: hashtag ideas for a post.

    A draft only; meta says nothing was posted and to
    check each tag and the platform rules yourself."""
    maker = maker_or_422("hashtag_gen")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, HASHTAG_STYLES, "style")
    if style in HASHTAG_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, HASHTAG_MAX, HASHTAG_STARTER_MAX, db, user)
    clean = _clean_prompt(topic)
    plat_clean = " ".join((platform or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still readable)"
                    if style == "galaxy" else style)
    plat_clause = (
        f' The platform: "{plat_clean}".' if plat_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {style_clause} hashtags for: "
        f"\"{clean}\".{plat_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "hashtags as numbered lines '1. #Hashtag — when "
        "to use it', each tag different, readable "
        "CamelCase with no spaces inside the tag, then "
        "'Tip:' with one line on how many to use per "
        "post. No misleading tags, no spam, and no "
        "claims that a tag is trending. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="hashtag_gen",
        title=title_line or f"Hashtags — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"platform": plat_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Hashtag draft only — nothing was posted; check each tag and the platform rules yourself before you use them."},
    )


def generate_fundraiser(db, user, *, cause, goal="",
                        style="community", count=5):
    """Fundraiser Maker: campaign steps for a cause.

    A draft only; meta says nothing was launched and
    no money was collected — check local rules first."""
    maker = maker_or_422("fundraiser")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, FUNDRAISER_STYLES, "style")
    if style in FUNDRAISER_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, FUNDRAISER_MAX, FUNDRAISER_STARTER_MAX, db, user)
    clean = _clean_prompt(cause)
    goal_clean = " ".join((goal or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still clear and honest)"
                    if style == "galaxy" else style)
    goal_clause = (
        f' The goal: "{goal_clean}".' if goal_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Plan a {style_clause} fundraiser with {count} "
        f"campaign steps for: \"{clean}\".{goal_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the steps as numbered lines '1. "
        "Step — what to do and who it helps', covering "
        "the story, outreach, the activity or event, "
        "and thanking supporters, then 'Tip:' with one "
        "line on checking local rules first. Only use "
        "details that were given — invent no amounts, "
        "dates, permits, or charity status; use "
        "[brackets] where a true detail is needed. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="fundraiser",
        title=title_line or f"Fundraiser — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"goal": goal_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Fundraiser draft only — nothing was launched and no money was collected; check local charity rules, permits, and tax duties before you start."},
    )

# ----- bizplan / coding / phrasebook / science / art / dance (build 27)
def generate_business_plan(db, user, *, idea, audience="",
                           style="lean", count=5):
    """Business Plan Maker: plan sections for an idea.

    A draft only; meta says it is not financial or
    legal advice — check licenses, taxes, real costs."""
    maker = maker_or_422("business_plan")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, BUSINESS_PLAN_STYLES, "style")
    if style in BUSINESS_PLAN_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, BUSINESS_PLAN_MAX,
                          BUSINESS_PLAN_STARTER_MAX, db, user)
    clean = _clean_prompt(idea)
    aud_clean = " ".join((audience or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a real workable business)"
                    if style == "galaxy" else style)
    aud_clause = (
        f' The audience: "{aud_clean}".' if aud_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style_clause} business plan with {count} "
        f"sections for: \"{clean}\".{aud_clause} Reply in "
        "exactly this shape: first line a short title, "
        "then the sections as numbered lines '1. Section "
        "— what to decide and one concrete first step', "
        "covering the offer, customers, pricing approach, "
        "marketing, costs to research, and first launch "
        "steps, then 'Tip:' with one line on validating "
        "the idea cheaply first. Only use details that "
        "were given — invent no revenue, market size, "
        "licenses, or legal facts; use [brackets] where "
        "a true number is needed. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="business_plan",
        title=title_line or f"Business plan — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": aud_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Business plan draft only — not financial or legal advice; check licenses, taxes, and real costs yourself before you spend or sign anything."},
    )


def generate_coding_challenge(db, user, *, topic, level="",
                              style="puzzle", count=5):
    """Coding Challenge Maker: practice challenges.

    A practice draft; meta says to run code safely
    and check every solution yourself."""
    maker = maker_or_422("coding_challenge")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, CODING_CHALLENGE_STYLES, "style")
    if style in CODING_CHALLENGE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, CODING_CHALLENGE_MAX,
                          CODING_CHALLENGE_STARTER_MAX, db, user)
    clean = _clean_prompt(topic)
    lvl_clean = " ".join((level or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still real code to write)"
                    if style == "galaxy" else style)
    lvl_clause = (
        f' The level: "{lvl_clean}".' if lvl_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Create {count} {style_clause} coding challenges "
        f"about: \"{clean}\".{lvl_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "challenges as numbered lines '1. Challenge name "
        "— the task, one small input/output example, and "
        "one hint (not the full solution)', each "
        "challenge different and a little harder than "
        "the last, then 'Tip:' with one line on testing "
        "your code. Safe practice code only — no "
        "passwords, scraping, or anything harmful. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="coding_challenge",
        title=title_line or f"Coding challenges — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"level": lvl_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Coding challenge practice draft only — run code safely in your own sandbox and check every solution and example yourself."},
    )


def generate_phrasebook(db, user, *, language, situation="",
                        style="friendly", count=5):
    """Phrasebook Maker: useful phrases to practice.

    A draft only; meta says translations can err —
    check with a dictionary or native speaker."""
    maker = maker_or_422("phrasebook")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, PHRASEBOOK_STYLES, "style")
    if style in PHRASEBOOK_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, PHRASEBOOK_MAX,
                          PHRASEBOOK_STARTER_MAX, db, user)
    clean = _clean_prompt(language)
    sit_clean = " ".join((situation or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still phrases people really say)"
                    if style == "galaxy" else style)
    sit_clause = (
        f' The situation: "{sit_clean}".' if sit_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {style_clause} phrases in: "
        f"\"{clean}\".{sit_clause} Reply in exactly this "
        "shape: first line a short title, then the "
        "phrases as numbered lines '1. Phrase in the "
        "language — what it means in English and a "
        "simple pronunciation guide', each phrase "
        "different and polite, then 'Tip:' with one "
        "line on practicing out loud. Use real, common "
        "phrases only; invent no fake words. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="phrasebook",
        title=title_line or f"Phrasebook — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"situation": sit_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Phrasebook draft only — translations and pronunciation can err; check each phrase with a dictionary or native speaker before you rely on it."},
    )


def generate_science_experiment(db, user, *, topic, age_group="",
                                style="kitchen", count=5):
    """Science Experiment Maker: safe experiments.

    Safe materials only; meta says adult supervision
    is required and to stop if anything is unsafe."""
    maker = maker_or_422("science_experiment")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, SCIENCE_EXPERIMENT_STYLES, "style")
    if style in SCIENCE_EXPERIMENT_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, SCIENCE_EXPERIMENT_MAX,
                          SCIENCE_EXPERIMENT_STARTER_MAX, db, user)
    clean = _clean_prompt(topic)
    age_clean = " ".join((age_group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still safe on a tabletop)"
                    if style == "galaxy" else style)
    age_clause = (
        f' The age group: "{age_clean}".' if age_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Create {count} {style_clause} science "
        f"experiments about: \"{clean}\".{age_clause} "
        "Reply in exactly this shape: first line a "
        "short title, then the experiments as numbered "
        "lines '1. Experiment name — safe materials, "
        "simple steps, and what to observe and why it "
        "happens', each experiment different, then "
        "'Tip:' with one line on writing down results. "
        "Safe household materials only — no fire, "
        "chemicals, electricity, sharp tools, or "
        "anything to eat or drink. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="science_experiment",
        title=title_line or f"Science experiments — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"age_group": age_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Science experiment draft only — adult supervision required, safe materials only, and stop at once if anything feels unsafe."},
    )


def generate_art_challenge(db, user, *, theme, medium="",
                           style="daily", count=5):
    """Art Challenge Maker: prompts to draw or make.

    Draft prompts; meta says to use safe materials
    and make original work of your own."""
    maker = maker_or_422("art_challenge")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, ART_CHALLENGE_STYLES, "style")
    if style in ART_CHALLENGE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, ART_CHALLENGE_MAX,
                          ART_CHALLENGE_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    med_clean = " ".join((medium or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still art you can really make)"
                    if style == "galaxy" else style)
    med_clause = (
        f' The medium: "{med_clean}".' if med_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Create {count} {style_clause} art challenges "
        f"about: \"{clean}\".{med_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "challenges as numbered lines '1. Challenge — "
        "what to make and one twist that pushes your "
        "skills', each challenge different, then 'Tip:' "
        "with one line on finishing even when it looks "
        "rough. Original ideas only — copy no existing "
        "artist's work or characters. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="art_challenge",
        title=title_line or f"Art challenges — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"medium": med_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Art challenge draft prompts only — use safe materials, make original work, and share only what is yours to share."},
    )


def generate_dance_routine(db, user, *, dance, music="",
                           style="fun", count=5):
    """Dance Routine Maker: steps with counts.

    A draft routine; meta says to warm up, clear
    space, and stop if anything hurts."""
    maker = maker_or_422("dance_routine")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, DANCE_ROUTINE_STYLES, "style")
    if style in DANCE_ROUTINE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, DANCE_ROUTINE_MAX,
                          DANCE_ROUTINE_STARTER_MAX, db, user)
    clean = _clean_prompt(dance)
    mus_clean = " ".join((music or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still steps a body can do)"
                    if style == "galaxy" else style)
    mus_clause = (
        f' The music: "{mus_clean}".' if mus_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Choreograph a {style_clause} dance routine "
        f"with {count} steps for: \"{clean}\"."
        f"{mus_clause} Reply in exactly this shape: "
        "first line a short title, then the steps as "
        "numbered lines '1. Step name — the counts, "
        "what your feet and arms do, and how it flows "
        "into the next step', building from easy to "
        "the big finish, then 'Tip:' with one line on "
        "practicing slowly first. Gentle, safe moves "
        "only — no lifts, flips, or risky stunts. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="dance_routine",
        title=title_line or f"Dance routine — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"music": mus_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Dance routine draft only — warm up first, clear your space, wear safe shoes, and stop if anything hurts."},
    )


# ----- craft / superhero / mocktail / fortune / camping / compliment (build 28)
def generate_craft_project(db, user, *, project, materials="",
                           style="easy", count=5):
    """Craft Project Maker: projects with materials/steps.

    A draft only; meta says to use safe tools and get
    adult help for sharp or hot tools."""
    maker = maker_or_422("craft_project")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, CRAFT_PROJECT_STYLES, "style")
    if style in CRAFT_PROJECT_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, CRAFT_PROJECT_MAX,
                          CRAFT_PROJECT_STARTER_MAX, db, user)
    clean = _clean_prompt(project)
    mat_clean = " ".join((materials or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still crafts you can really make)"
                    if style == "galaxy" else style)
    mat_clause = (
        f' Materials on hand: "{mat_clean}".' if mat_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Create {count} {style_clause} craft projects "
        f"about: \"{clean}\".{mat_clause} Reply in exactly "
        "this shape: first line a short title, then the "
        "projects as numbered lines '1. Project name — "
        "materials you need and the main steps in order', "
        "each project different, then 'Tip:' with one "
        "line on tidying up and drying time. Safe, simple "
        "materials only — no power tools, flames, or "
        "anything toxic. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="craft_project",
        title=title_line or f"Craft projects — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"materials": mat_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Craft project draft only — use safe tools, get adult help for anything sharp or hot, and let glue and paint dry fully."},
    )


def generate_superhero(db, user, *, hero, city="",
                       style="classic", count=5):
    """Superhero Maker: an original hero profile.

    Fictional draft only; meta says to invent your own
    hero and copy no existing character."""
    maker = maker_or_422("superhero")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, SUPERHERO_STYLES, "style")
    if style in SUPERHERO_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, SUPERHERO_MAX,
                          SUPERHERO_STARTER_MAX, db, user)
    clean = _clean_prompt(hero)
    city_clean = " ".join((city or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still one clear hero)"
                    if style == "galaxy" else style)
    city_clause = (
        f' The city or setting: "{city_clean}".' if city_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Invent a {style_clause} original superhero for: "
        f"\"{clean}\".{city_clause} Reply in exactly this "
        "shape: first line the hero name as a short "
        f"title, then {count} numbered lines '1. Power "
        "or trait — what it does and one fun limit or "
        "weakness', then 'Tip:' with the hero motto in "
        "one line. Wholly original — copy no existing "
        "comic, movie, or book character, name, or "
        "costume. Kind hero only. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="superhero",
        title=title_line or f"Superhero — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"city": city_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Superhero draft only — a fictional hero of your own; invent your own name and costume and copy no existing character."},
    )


def generate_mocktail(db, user, *, flavor, occasion="",
                      style="fruity", count=5):
    """Mocktail Maker: alcohol-free drink recipes.

    A draft only; meta says to check allergies and
    wash fresh fruit before serving."""
    maker = maker_or_422("mocktail")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, MOCKTAIL_STYLES, "style")
    if style in MOCKTAIL_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, MOCKTAIL_MAX,
                          MOCKTAIL_STARTER_MAX, db, user)
    clean = _clean_prompt(flavor)
    occ_clean = " ".join((occasion or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still drinks you can really pour)"
                    if style == "galaxy" else style)
    occ_clause = (
        f' The occasion: "{occ_clean}".' if occ_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Create {count} {style_clause} alcohol-free "
        f"mocktail recipes with: \"{clean}\".{occ_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the recipes as numbered lines '1. "
        "Drink name — ingredients with amounts, how to "
        "mix, and a garnish', each recipe different, "
        "then 'Tip:' with one line on chilling glasses. "
        "No alcohol of any kind and no health claims. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="mocktail",
        title=title_line or f"Mocktails — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"occasion": occ_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Mocktail draft only — alcohol-free recipes; check allergies for everyone drinking and wash fresh fruit before you serve."},
    )


def generate_fortune_cookie(db, user, *, theme, audience="",
                            style="lucky", count=5):
    """Fortune Cookie Maker: messages for fun.

    For fun only; meta says fortunes are not
    predictions and not advice to act on."""
    maker = maker_or_422("fortune_cookie")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, FORTUNE_COOKIE_STYLES, "style")
    if style in FORTUNE_COOKIE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, FORTUNE_COOKIE_MAX,
                          FORTUNE_COOKIE_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    aud_clean = " ".join((audience or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still short cookie messages)"
                    if style == "galaxy" else style)
    aud_clause = (
        f' The audience: "{aud_clean}".' if aud_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {style_clause} fortune cookie "
        f"messages about: \"{clean}\".{aud_clause} Reply "
        "in exactly this shape: first line a short "
        "title, then the fortunes as numbered lines '1. "
        "Fortune — one short kind message, plus lucky "
        "numbers for fun', each fortune different, then "
        "'Tip:' with one line on printing them small. "
        "Kind and hopeful only — no predictions about "
        "health, money, or love. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="fortune_cookie",
        title=title_line or f"Fortune cookies — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": aud_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Fortune cookie messages for fun only — they are not predictions and not advice; make your own choices."},
    )


def generate_camping_guide(db, user, *, place, group="",
                           style="family", count=5):
    """Camping Guide Maker: tips for a trip outdoors.

    A draft guide; meta says to check weather and
    park/fire rules and to leave no trace."""
    maker = maker_or_422("camping_guide")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, CAMPING_GUIDE_STYLES, "style")
    if style in CAMPING_GUIDE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, CAMPING_GUIDE_MAX,
                          CAMPING_GUIDE_STARTER_MAX, db, user)
    clean = _clean_prompt(place)
    grp_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a real safe trip)"
                    if style == "galaxy" else style)
    grp_clause = (
        f' The group: "{grp_clean}".' if grp_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style_clause} camping guide with "
        f"{count} tips for: \"{clean}\".{grp_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the tips as numbered lines '1. Tip "
        "— what to pack, do, or watch for and why', "
        "covering shelter, food and water, weather, "
        "wildlife, and stargazing, then 'Tip:' with one "
        "line on telling someone your plans. Invent no "
        "park names, fees, or rules for a real place. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="camping_guide",
        title=title_line or f"Camping guide — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": grp_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Camping guide draft only — check the weather and park and fire rules yourself, tell someone your plans, and leave no trace."},
    )


def generate_compliment(db, user, *, person, occasion="",
                        style="heartfelt", count=5):
    """Compliment Maker: kind words to share.

    Draft wording only; meta says to only say what
    is true and to respect boundaries."""
    maker = maker_or_422("compliment")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, COMPLIMENT_STYLES, "style")
    if style in COMPLIMENT_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, COMPLIMENT_MAX,
                          COMPLIMENT_STARTER_MAX, db, user)
    clean = _clean_prompt(person)
    occ_clean = " ".join((occasion or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still words you can really say)"
                    if style == "galaxy" else style)
    occ_clause = (
        f' The occasion: "{occ_clean}".' if occ_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {count} {style_clause} compliments for: "
        f"\"{clean}\".{occ_clause} Reply in exactly this "
        "shape: first line a short title, then the "
        "compliments as numbered lines '1. Compliment — "
        "one or two kind, specific sentences', each "
        "compliment different, then 'Tip:' with one line "
        "on saying it like you mean it. Kind and "
        "respectful only — nothing about bodies or "
        "anything unwanted. No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="compliment",
        title=title_line or f"Compliments — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"occasion": occ_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Compliment draft wording only — only say what is true, keep it kind, and respect boundaries if someone seems uncomfortable."},
    )



# ----- picnic / stargazing / photo / kindness / karaoke / puppet (build 29)

def generate_picnic_plan(db, user, *, spot, group="",
                         style="classic", count=5):
    """Picnic Plan Maker: ideas for a day outside.

    A draft only; meta says to check the weather,
    food safety, and allergies, and to clean up."""
    maker = maker_or_422("picnic_plan")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, PICNIC_PLAN_STYLES, "style")
    if style in PICNIC_PLAN_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, PICNIC_PLAN_MAX,
                          PICNIC_PLAN_STARTER_MAX, db, user)
    clean = _clean_prompt(spot)
    grp_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a picnic you can really pack)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The group: "{grp_clean}".' if grp_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Plan a {style_clause} picnic with {count} ideas for: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the ideas as numbered lines '1. Idea — food, drink, game, or comfort item to bring and why', covering food, drinks, shade, games, and cleanup, "
        "then 'Tip:' with one line of friendly advice. "
        "Simple, packable food only; no alcohol. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="picnic_plan",
        title=title_line or f"Picnic plan — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": grp_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Picnic plan draft only — check the weather before you go, keep cold food cold and hot food hot, check allergies for everyone eating, and clean up everything you bring."},
    )



def generate_stargazing(db, user, *, place, group="",
                        style="beginner", count=5):
    """Stargazing Maker: targets for a night sky watch.

    A draft guide; meta says to check weather and
    a local sky chart and never look at the sun."""
    maker = maker_or_422("stargazing")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, STARGAZING_STYLES, "style")
    if style in STARGAZING_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, STARGAZING_MAX,
                          STARGAZING_STARTER_MAX, db, user)
    clean = _clean_prompt(place)
    grp_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still targets you can really look for)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The group: "{grp_clean}".' if grp_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style_clause} stargazing guide with {count} targets for: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the targets as numbered lines '1. Target — what to look for in the night sky and a simple way to find it', covering bright stars, constellations, the Moon, and planets in general terms, "
        "then 'Tip:' with one line of friendly advice. "
        "General sky guidance only — invent no dates, times, or events for a real place, and never suggest looking at the Sun. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="stargazing",
        title=title_line or f"Stargazing guide — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": grp_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Stargazing guide draft only — check the weather and cloud cover and a local sky chart for your date, pick a safe dark spot, dress warm, and never look directly at the sun."},
    )



def generate_photo_challenge(db, user, *, theme, camera="",
                             style="fun", count=5):
    """Photo Challenge Maker: prompts to shoot.

    Draft prompts only; meta says to ask
    permission and respect private property."""
    maker = maker_or_422("photo_challenge")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, PHOTO_CHALLENGE_STYLES, "style")
    if style in PHOTO_CHALLENGE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, PHOTO_CHALLENGE_MAX,
                          PHOTO_CHALLENGE_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    cam_clean = " ".join((camera or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still photos you can really take)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The camera: "{cam_clean}".' if cam_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Create {count} {style_clause} photo challenge prompts about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the prompts as numbered lines '1. Prompt — what to photograph and one simple composition tip', each prompt different, "
        "then 'Tip:' with one line of friendly advice. "
        "Safe, legal spots only; no trespassing and no photographing strangers up close. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="photo_challenge",
        title=title_line or f"Photo challenge — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"camera": cam_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Photo challenge draft prompts only — ask permission before photographing people, respect private property and posted rules, and take original photos of your own."},
    )



def generate_kindness_challenge(db, user, *, group, occasion="",
                                style="gentle", count=5):
    """Kindness Challenge Maker: small kind acts.

    Draft ideas only; meta says to keep acts
    safe and welcome and respect boundaries."""
    maker = maker_or_422("kindness_challenge")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, KINDNESS_CHALLENGE_STYLES, "style")
    if style in KINDNESS_CHALLENGE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, KINDNESS_CHALLENGE_MAX,
                          KINDNESS_CHALLENGE_STARTER_MAX, db, user)
    clean = _clean_prompt(group)
    occ_clean = " ".join((occasion or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still kind acts you can really do)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The occasion: "{occ_clean}".' if occ_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Create {count} {style_clause} kindness challenge acts for: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the acts as numbered lines '1. Act — one small kind thing to do and how to do it warmly', each act different, "
        "then 'Tip:' with one line of friendly advice. "
        "Safe and welcome acts only — nothing that needs money, personal details, or showing up uninvited. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="kindness_challenge",
        title=title_line or f"Kindness challenge — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"occasion": occ_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Kindness challenge draft ideas only — keep every act safe and welcome, respect boundaries if someone says no, and never share personal details to do a kind act."},
    )



def generate_karaoke_night(db, user, *, theme, group="",
                           style="family", count=5):
    """Karaoke Night Maker: rounds for a singalong.

    A draft plan only, with no song lyrics;
    meta says to take turns and mind volume."""
    maker = maker_or_422("karaoke_night")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, KARAOKE_NIGHT_STYLES, "style")
    if style in KARAOKE_NIGHT_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, KARAOKE_NIGHT_MAX,
                          KARAOKE_NIGHT_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    grp_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a night you can really sing)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The group: "{grp_clean}".' if grp_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Plan a {style_clause} karaoke night with {count} rounds about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the rounds as numbered lines '1. Round name — the kind of songs to pick, who sings, and one fun twist', each round different, "
        "then 'Tip:' with one line of friendly advice. "
        "Song kinds and well-known titles only — reproduce no song lyrics at all. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="karaoke_night",
        title=title_line or f"Karaoke night — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": grp_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Karaoke night draft plan only — no lyrics are included, so use your own karaoke tracks; take turns, keep the volume neighbor-friendly, and follow venue rules."},
    )



def generate_puppet_show(db, user, *, story, audience="",
                         style="funny", count=5):
    """Puppet Show Maker: an original mini script.

    Draft only; meta says to invent your own
    characters and use safe props."""
    maker = maker_or_422("puppet_show")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, PUPPET_SHOW_STYLES, "style")
    if style in PUPPET_SHOW_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, PUPPET_SHOW_MAX,
                          PUPPET_SHOW_STARTER_MAX, db, user)
    clean = _clean_prompt(story)
    aud_clean = " ".join((audience or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a show you can really perform)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The audience: "{aud_clean}".' if aud_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style_clause} original puppet show with {count} scenes about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the scenes as numbered lines '1. Scene name — who is on stage, what happens, and one short line to say', in story order, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly original characters and story — copy no existing show, character, or song. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="puppet_show",
        title=title_line or f"Puppet show — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": aud_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Puppet show draft script only — invent your own characters and story, copy no existing show, and use safe props with adult help for anything sharp."},
    )


# ----- party / campfire / treasure / robot / game night / lullaby (build 30)

def generate_party_plan(db, user, *, occasion, group="",
                         style="fun", count=5):
    """Party Plan Maker: ideas for a celebration.

    A draft only; meta says to check allergies
    and mind the neighbors and venue rules."""
    maker = maker_or_422("party_plan")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, PARTY_PLAN_STYLES, "style")
    if style in PARTY_PLAN_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, PARTY_PLAN_MAX,
                          PARTY_PLAN_STARTER_MAX, db, user)
    clean = _clean_prompt(occasion)
    opt_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a party you can really host)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The group: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Plan a {style_clause} party with {count} ideas for: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the ideas as numbered lines '1. Idea — food, game, decoration, or timing step to plan and why', covering welcome, food and drinks, games, music, and cleanup, "
        "then 'Tip:' with one line of friendly advice. "
        "Simple, affordable ideas only; no alcohol. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="party_plan",
        title=title_line or f"Party plan — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Party plan draft only — check allergies for everyone eating, mind the neighbors and venue rules, keep exits clear, and clean up after."},
    )



def generate_campfire_story(db, user, *, theme, audience="",
                         style="cozy", count=5):
    """Campfire Story Maker: an original tale in beats.

    Draft only; meta says fire safety first and
    never leave a fire unattended."""
    maker = maker_or_422("campfire_story")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, CAMPFIRE_STORY_STYLES, "style")
    if style in CAMPFIRE_STORY_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, CAMPFIRE_STORY_MAX,
                          CAMPFIRE_STORY_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((audience or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a story you can really tell aloud)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The audience: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style_clause} original campfire story with {count} beats about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the beats as numbered lines '1. Beat name — what happens and one short line to say aloud', in story order with a gentle ending, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly original characters and story — copy no existing tale, character, or song; keep any spooky parts mild. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="campfire_story",
        title=title_line or f"Campfire story — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Campfire story draft only — an original story to tell aloud; practice fire safety, keep a safe distance from flames, and never leave a fire unattended."},
    )



def generate_treasure_map(db, user, *, place, group="",
                         style="backyard", count=5):
    """Treasure Map Maker: clues for a hunt.

    Draft clues only; meta says safe, familiar
    places only and ask permission first."""
    maker = maker_or_422("treasure_map")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, TREASURE_MAP_STYLES, "style")
    if style in TREASURE_MAP_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, TREASURE_MAP_MAX,
                          TREASURE_MAP_STARTER_MAX, db, user)
    clean = _clean_prompt(place)
    opt_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still clues you can really follow)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The group: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Create a {style_clause} treasure map with {count} clues for: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the clues as numbered lines '1. Clue — a short riddle or direction and where it leads next', in hunt order ending at the treasure, "
        "then 'Tip:' with one line of friendly advice. "
        "Safe, familiar spots only — no digging, climbing, roads, or entering anyone else's property. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="treasure_map",
        title=title_line or f"Treasure map — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Treasure map draft clues only — hide clues in safe, familiar places, ask permission before using anyone else's space, respect private property, and supervise kids on the hunt."},
    )



def generate_robot_design(db, user, *, job, trait="",
                         style="friendly", count=5):
    """Robot Design Maker: a fictional robot in features.

    Draft design only; meta says build nothing
    unsafe and get adult help for tools."""
    maker = maker_or_422("robot_design")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, ROBOT_DESIGN_STYLES, "style")
    if style in ROBOT_DESIGN_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, ROBOT_DESIGN_MAX,
                          ROBOT_DESIGN_STARTER_MAX, db, user)
    clean = _clean_prompt(job)
    opt_clean = " ".join((trait or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a robot design you can really imagine and draw)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The trait: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Design a {style_clause} fictional robot with {count} features for this job: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the features as numbered lines '1. Feature — what it does and how it helps with the job', covering look, movement, tools, personality, and safety, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly original fictional design — copy no existing robot character; no weapons. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="robot_design",
        title=title_line or f"Robot design — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"trait": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Robot design draft only — a fictional design to imagine and draw; build nothing unsafe, and get adult help for batteries, motors, wiring, and tools."},
    )



def generate_game_night(db, user, *, theme, group="",
                         style="family", count=5):
    """Game Night Maker: rounds for a games evening.

    A draft plan only; meta says to take turns
    and keep it friendly."""
    maker = maker_or_422("game_night")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, GAME_NIGHT_STYLES, "style")
    if style in GAME_NIGHT_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, GAME_NIGHT_MAX,
                          GAME_NIGHT_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a night you can really play)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The group: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Plan a {style_clause} game night with {count} rounds about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the rounds as numbered lines '1. Round name — the kind of game to play, who plays, and one fun twist', each round different, mixing quick and longer games, "
        "then 'Tip:' with one line of friendly advice. "
        "Game kinds and well-known titles only — reproduce no rulebook text; games you already own or can play with cards and paper. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="game_night",
        title=title_line or f"Game night — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Game night draft plan only — take turns, keep it friendly when someone loses, mind the volume, and use games and rules you already own."},
    )



def generate_lullaby(db, user, *, theme, audience="",
                         style="gentle", count=5):
    """Lullaby Maker: an original song in verses.

    Draft lyrics only; meta says copy no
    existing song and sing it softly."""
    maker = maker_or_422("lullaby")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, LULLABY_STYLES, "style")
    if style in LULLABY_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, LULLABY_MAX,
                          LULLABY_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((audience or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a lullaby you can really sing)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The audience: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write a {style_clause} original lullaby with {count} verses about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the verses as numbered lines '1. Verse — two soft rhyming lines to sing', with a gentle repeating refrain idea woven in, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly original lyrics — copy no existing song, melody, or character. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="lullaby",
        title=title_line or f"Lullaby — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"audience": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Lullaby draft only — original lyrics — sing it softly to your own tune; copy no existing song, and keep volume low for little ears."},
    )


# ----- talent / sleepover / snow day / treehouse / handshake / parade (build 31)

def generate_talent_show(db, user, *, theme, group="",
                         style="fun", count=5):
    """Talent Show Maker: a lineup of acts.

    A draft only; meta says to cheer every
    performer and keep acts safe and kind."""
    maker = maker_or_422("talent_show")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, TALENT_SHOW_STYLES, "style")
    if style in TALENT_SHOW_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, TALENT_SHOW_MAX,
                          TALENT_SHOW_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a show you can really stage)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The group: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Plan a {style_clause} talent show with {count} acts about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the acts as numbered lines '1. Act name — who performs, what they do, and what they need', mixing music, comedy, dance, and surprise acts, with a warm host welcome first, "
        "then 'Tip:' with one line of friendly advice. "
        "Original acts only — no copied song lyrics or routines; every act safe, kind, and welcome for all ages. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="talent_show",
        title=title_line or f"Talent show — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Talent show draft only — cheer every performer, keep acts safe and kind, get permission for music and photos, and mind the volume."},
    )


def generate_sleepover_plan(db, user, *, theme, group="",
                         style="cozy", count=5):
    """Sleepover Plan Maker: ideas for the night.

    A draft only; meta says to check allergies
    and agree a lights-out time."""
    maker = maker_or_422("sleepover_plan")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, SLEEPOVER_PLAN_STYLES, "style")
    if style in SLEEPOVER_PLAN_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, SLEEPOVER_PLAN_MAX,
                          SLEEPOVER_PLAN_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a sleepover you can really host)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The group: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Plan a {style_clause} sleepover with {count} ideas about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the ideas as numbered lines '1. Idea — a snack, game, or cozy step and when it happens', covering welcome, snacks, games, story or movie time, and a calm wind-down, "
        "then 'Tip:' with one line of friendly advice. "
        "Simple, affordable ideas only; no alcohol; a clear lights-out time at the end. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="sleepover_plan",
        title=title_line or f"Sleepover plan — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Sleepover plan draft only — check allergies for everyone eating, agree a lights-out time with parents, supervise games, and keep exits clear."},
    )


def generate_snow_day_plan(db, user, *, theme, group="",
                         style="cozy", count=5):
    """Snow Day Plan Maker: ideas indoors and out.

    A draft only; meta says dress in warm
    layers and watch for ice."""
    maker = maker_or_422("snow_day_plan")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, SNOW_DAY_PLAN_STYLES, "style")
    if style in SNOW_DAY_PLAN_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, SNOW_DAY_PLAN_MAX,
                          SNOW_DAY_PLAN_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a snow day you can really enjoy)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The group: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Plan a {style_clause} snow day with {count} ideas for: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the ideas as numbered lines '1. Idea — an indoor or outdoor activity and what you need', mixing snowy outdoor fun with cozy warm-up breaks, "
        "then 'Tip:' with one line of friendly advice. "
        "Safe spots only — no frozen ponds, roads, or steep sledding hills; warm drinks and dry clothes ready. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="snow_day_plan",
        title=title_line or f"Snow day plan — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Snow day plan draft only — dress in warm layers, watch for ice and traffic, take warm-up breaks, and check the weather before heading out."},
    )


def generate_treehouse_design(db, user, *, theme, trait="",
                         style="cozy", count=5):
    """Treehouse Design Maker: a fictional design.

    Draft design only; meta says build nothing
    unsafe and get adult help for heights."""
    maker = maker_or_422("treehouse_design")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, TREEHOUSE_DESIGN_STYLES, "style")
    if style in TREEHOUSE_DESIGN_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, TREEHOUSE_DESIGN_MAX,
                          TREEHOUSE_DESIGN_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((trait or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a treehouse design you can really imagine and draw)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The must-have: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Design a {style_clause} fictional treehouse with {count} features about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the features as numbered lines '1. Feature — what it is and how it makes the treehouse special', covering entrance, lookout, storage, cozy corner, and safety, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly original fictional design — copy no existing treehouse from a show or book. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="treehouse_design",
        title=title_line or f"Treehouse design — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"trait": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Treehouse design draft only — a fictional design to imagine and draw; build nothing unsafe, check tree health and local rules, and get adult help for tools and heights."},
    )


def generate_secret_handshake(db, user, *, club, vibe="",
                         style="silly", count=5):
    """Secret Handshake Maker: moves for a club.

    Draft moves only; meta says keep them
    gentle and include everyone."""
    maker = maker_or_422("secret_handshake")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, SECRET_HANDSHAKE_STYLES, "style")
    if style in SECRET_HANDSHAKE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, SECRET_HANDSHAKE_MAX,
                          SECRET_HANDSHAKE_STARTER_MAX, db, user)
    clean = _clean_prompt(club)
    opt_clean = " ".join((vibe or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a handshake you can really learn)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The vibe: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Invent a {style_clause} original secret handshake with {count} moves for: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the moves as numbered lines '1. Move name — what hands and arms do and the count', in order, ending with an original club sign-off phrase, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly original moves — copy no handshake from a show or team; gentle moves only, no hitting or grabbing. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="secret_handshake",
        title=title_line or f"Secret handshake — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"vibe": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Secret handshake draft only — keep the moves gentle, include everyone who wants in, and practice slowly so nobody gets hurt."},
    )


def generate_parade_plan(db, user, *, theme, group="",
                         style="festive", count=5):
    """Parade Plan Maker: ideas for a procession.

    A draft only; meta says check permits
    and keep the route safe from traffic."""
    maker = maker_or_422("parade_plan")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, PARADE_PLAN_STYLES, "style")
    if style in PARADE_PLAN_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, PARADE_PLAN_MAX,
                          PARADE_PLAN_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a parade you can really hold)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The group: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Plan a {style_clause} parade with {count} ideas about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the ideas as numbered lines '1. Idea — a float, costume, music, or timing step and why', covering theme, costumes, music, route, and cleanup, "
        "then 'Tip:' with one line of friendly advice. "
        "Original costumes and banners only — copy no existing characters; simple, affordable ideas. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="parade_plan",
        title=title_line or f"Parade plan — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Parade plan draft only — check permits and local rules first, keep the route safe from traffic, watch the weather, and clean up after."},
    )


# ----- beach / blanket fort / lemonade / kite / rain / club rules (build 32)

def generate_beach_day_plan(db, user, *, theme, group="",
                         style="sunny", count=5):
    """Beach Day Plan Maker: ideas draft.

    A draft only; see meta note for safety guidance."""
    maker = maker_or_422("beach_day_plan")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, BEACH_DAY_PLAN_STYLES, "style")
    if style in BEACH_DAY_PLAN_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, BEACH_DAY_PLAN_MAX,
                          BEACH_DAY_PLAN_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a beach day you can really enjoy)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The group: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Plan a {style_clause} beach day with {count} ideas about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the ideas as numbered lines '1. Idea — a beach activity, snack, or shade break and when it happens', covering arrival, swimming, games, shade and snack breaks, and packing up clean, "
        "then 'Tip:' with one line of friendly advice. "
        "Simple, affordable ideas only; leave the beach cleaner than you found it. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="beach_day_plan",
        title=title_line or f"Beach day plan — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Beach day plan draft only — use sunscreen and reapply it, swim only where a lifeguard watches, check the weather and water, and drink plenty of water."},
    )


def generate_blanket_fort(db, user, *, theme, trait="",
                         style="cozy", count=5):
    """Blanket Fort Maker: features draft.

    A draft only; see meta note for safety guidance."""
    maker = maker_or_422("blanket_fort")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, BLANKET_FORT_STYLES, "style")
    if style in BLANKET_FORT_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, BLANKET_FORT_MAX,
                          BLANKET_FORT_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((trait or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a blanket fort you can really build)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The must-have: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Design a {style_clause} blanket fort with {count} features about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the features as numbered lines '1. Feature — what it is and how it makes the fort special', covering entrance, roof, cozy corner, reading light, and storage, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly original design using blankets, cushions, and chairs you already have; nothing heavy overhead. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="blanket_fort",
        title=title_line or f"Blanket fort — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"trait": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Blanket fort draft only — keep exits clear, no candles or heaters inside, nothing heavy overhead, and ask before borrowing every blanket in the house."},
    )


def generate_lemonade_stand(db, user, *, theme, group="",
                         style="cheerful", count=5):
    """Lemonade Stand Maker: ideas draft.

    A draft only; see meta note for safety guidance."""
    maker = maker_or_422("lemonade_stand")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, LEMONADE_STAND_STYLES, "style")
    if style in LEMONADE_STAND_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, LEMONADE_STAND_MAX,
                          LEMONADE_STAND_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a lemonade stand you can really run)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The group: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Plan a {style_clause} lemonade stand with {count} ideas about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the ideas as numbered lines '1. Idea — a sign, setup, serving, or cleanup step and why', covering theme, signs, cups and ice, serving kindly, and cleanup, "
        "then 'Tip:' with one line of friendly advice. "
        "Original signs and names only; simple, affordable supplies; no health claims about the drinks. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="lemonade_stand",
        title=title_line or f"Lemonade stand — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Lemonade stand draft only — check local rules first, get adult help, wash hands, keep drinks cold and covered, and clean up after."},
    )


def generate_kite_design(db, user, *, theme, trait="",
                         style="colorful", count=5):
    """Kite Design Maker: features draft.

    A draft only; see meta note for safety guidance."""
    maker = maker_or_422("kite_design")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, KITE_DESIGN_STYLES, "style")
    if style in KITE_DESIGN_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, KITE_DESIGN_MAX,
                          KITE_DESIGN_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((trait or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a kite design you can really imagine and draw)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The must-have: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Design a {style_clause} fictional kite with {count} features about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the features as numbered lines '1. Feature — what it is and how it makes the kite special', covering shape, colors, tail, string and handle, and a first flight, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly original fictional design — copy no existing kite from a show or book. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="kite_design",
        title=title_line or f"Kite design — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"trait": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Kite design draft only — a fictional design to imagine and draw; fly away from power lines and roads, check the weather, and get adult help for tools."},
    )


def generate_rain_day_plan(db, user, *, theme, group="",
                         style="cozy", count=5):
    """Rain Day Plan Maker: ideas draft.

    A draft only; see meta note for safety guidance."""
    maker = maker_or_422("rain_day_plan")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, RAIN_DAY_PLAN_STYLES, "style")
    if style in RAIN_DAY_PLAN_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, RAIN_DAY_PLAN_MAX,
                          RAIN_DAY_PLAN_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((group or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a rain day you can really enjoy)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The group: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Plan a {style_clause} rain day with {count} ideas for: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the ideas as numbered lines '1. Idea — an indoor or puddle-safe activity and what you need', mixing cozy indoor fun with a short splash outside only if there is no thunder, "
        "then 'Tip:' with one line of friendly advice. "
        "Simple ideas with things you already have; dry clothes and towels ready. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="rain_day_plan",
        title=title_line or f"Rain day plan — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"group": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Rain day plan draft only — stay inside during thunder and lightning, keep floors dry so nobody slips, and check the weather before heading out."},
    )


def generate_club_rules(db, user, *, club, vibe="",
                         style="kind", count=5):
    """Club Rules Maker: rules draft.

    A draft only; see meta note for safety guidance."""
    maker = maker_or_422("club_rules")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, CLUB_RULES_STYLES, "style")
    if style in CLUB_RULES_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, CLUB_RULES_MAX,
                          CLUB_RULES_STARTER_MAX, db, user)
    clean = _clean_prompt(club)
    opt_clean = " ".join((vibe or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still club rules you can really agree on)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The vibe: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {style_clause} original club rules with {count} rules for: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the rules as numbered lines '1. Rule name — the rule in kind, clear words and why it helps', covering welcoming, listening, taking turns, looking after things, and fixing mistakes kindly, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly original rules; positive wording only, no punishments, nobody left out. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="club_rules",
        title=title_line or f"Club rules — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"vibe": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Club rules draft only — include everyone who wants in, review the rules together, keep them kind, and change any rule that stops being fair."},
    )


def generate_snow_globe(db, user, *, theme, trait="",
                         style="cozy", count=5):
    """Snow Globe Maker: features draft.

    A draft only; see meta note for safety guidance."""
    maker = maker_or_422("snow_globe")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, SNOW_GLOBE_STYLES, "style")
    if style in SNOW_GLOBE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, SNOW_GLOBE_MAX,
                          SNOW_GLOBE_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((trait or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a snow globe design you can picture on a shelf)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The must-have: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Design a {style_clause} snow globe with {count} features about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the features as numbered lines '1. Feature — what it is and how it makes the globe special', covering the tiny scene inside, the base, the falling snow or sparkle, any music or light, and the shake moment, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly original fictional design described in words only; no instructions for sealing liquids or wiring lights. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="snow_globe",
        title=title_line or f"Snow globe — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"trait": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Snow globe draft only — a fictional design; glass breaks, so handle real globes with care, keep them away from edges, and get adult help with tools or glue."},
    )


def generate_paper_airplane(db, user, *, theme, trait="",
                         style="speedy", count=5):
    """Paper Airplane Maker: features draft.

    A draft only; see meta note for safety guidance."""
    maker = maker_or_422("paper_airplane")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, PAPER_AIRPLANE_STYLES, "style")
    if style in PAPER_AIRPLANE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, PAPER_AIRPLANE_MAX,
                          PAPER_AIRPLANE_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((trait or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a paper airplane you can really fold)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The must-have: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Design a {style_clause} paper airplane with {count} features about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the features as numbered lines '1. Feature — the fold, wing, or decoration and what it does in flight', covering nose shape, wing shape, the main folds, decorations, and launch style, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly original design; plain paper only, nothing sharp or weighted added, folds described in simple words. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="paper_airplane",
        title=title_line or f"Paper airplane — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"trait": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Paper airplane draft only — never throw at faces or eyes, fly away from roads and breakable things, and pick up every plane you land."},
    )


def generate_fortune_teller(db, user, *, theme, vibe="",
                         style="silly", count=5):
    """Fortune Teller Maker: fortunes draft.

    A draft only; see meta note for safety guidance."""
    maker = maker_or_422("fortune_teller")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, FORTUNE_TELLER_STYLES, "style")
    if style in FORTUNE_TELLER_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, FORTUNE_TELLER_MAX,
                          FORTUNE_TELLER_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((vibe or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a paper fortune teller you can really fold)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The vibe: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Write {style_clause} paper fortune teller fortunes with {count} fortunes about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the fortunes as numbered lines '1. Color or number — the kind fortune it reveals', covering colors, numbers, lucky wishes, silly surprises, and kind compliments, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly original, kind and encouraging fortunes only; no scary or mean fortunes and no real predictions. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="fortune_teller",
        title=title_line or f"Fortune teller — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"vibe": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Fortune teller draft only — paper fortunes are just for fun, not real predictions; keep every fortune kind and let anyone pass."},
    )


def generate_magic_potion(db, user, *, theme, trait="",
                         style="bubbly", count=5):
    """Magic Potion Maker: ingredients draft.

    A draft only; see meta note for safety guidance."""
    maker = maker_or_422("magic_potion")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, MAGIC_POTION_STYLES, "style")
    if style in MAGIC_POTION_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, MAGIC_POTION_MAX,
                          MAGIC_POTION_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((trait or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a pretend potion for a story, never a real drink)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The must-have: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Invent a {style_clause} magic potion with {count} ingredients about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the ingredients as numbered lines '1. Ingredient — what it looks like and the pretend magic it adds', covering color, bubbles, sparkle, the scent in the story, and the pretend effect, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly fictional pretend ingredients only; no real chemicals and nothing to actually mix or drink. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="magic_potion",
        title=title_line or f"Magic potion — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"trait": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Magic potion draft only — a fictional recipe for pretend play; never drink pretend potions or mix real chemicals, and get adult help for any real kitchen fun."},
    )


def generate_dragon_egg(db, user, *, theme, trait="",
                         style="scaly", count=5):
    """Dragon Egg Maker: features draft.

    A draft only; see meta note for safety guidance."""
    maker = maker_or_422("dragon_egg")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, DRAGON_EGG_STYLES, "style")
    if style in DRAGON_EGG_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, DRAGON_EGG_MAX,
                          DRAGON_EGG_STARTER_MAX, db, user)
    clean = _clean_prompt(theme)
    opt_clean = " ".join((trait or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a pretend dragon egg for a story)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The must-have: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Design a {style_clause} dragon egg with {count} features about: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the features as numbered lines '1. Feature — what it looks like and the story it tells', covering shell colors, scale pattern, glow, the nest, and hatching-day story, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly original fictional design; dragons and their eggs are pretend. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="dragon_egg",
        title=title_line or f"Dragon egg — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"trait": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Dragon egg draft only — a fictional design; dragons and their eggs are pretend, so enjoy the story and leave real eggs and nests alone."},
    )


def generate_secret_code(db, user, *, club, vibe="",
                         style="silly", count=5):
    """Secret Code Maker: symbols draft.

    A draft only; see meta note for safety guidance."""
    maker = maker_or_422("secret_code")
    plans.require_feature(db, user, maker["feature"])
    _option_or_422(style, SECRET_CODE_STYLES, "style")
    if style in SECRET_CODE_CREATOR_STYLES:
        plans.require_feature(db, user, "makers_full")
    count = _count_or_422(count, SECRET_CODE_MAX,
                          SECRET_CODE_STARTER_MAX, db, user)
    clean = _clean_prompt(club)
    opt_clean = " ".join((vibe or "").split()).strip()[:200]
    require_budget(db, user, "text")
    style_clause = ("galaxy-themed (stars, orbits, and cosmic "
                    "wonder, still a fun code friends can really use for notes)"
                    if style == "galaxy" else style)
    opt_clause = (
        f' The vibe: "{opt_clean}".' if opt_clean else "")
    text, provider, model = _generate_text(
        db, user,
        f"Invent a {style_clause} secret code with {count} symbols for: \"{clean}\".{opt_clause} "
        "Reply in exactly this shape: first line a short "
        "title, then the symbols as numbered lines '1. Symbol or letter swap — what it stands for and a tiny example', covering letters, numbers, secret words, and a decoder key, "
        "then 'Tip:' with one line of friendly advice. "
        "Wholly original fun code only; no real passwords or private information. "
        "No extra commentary.",
    )
    title_line = text.splitlines()[0].strip().strip("#*\" ") if text.splitlines() else ""
    return _text_creation(
        db, user, kind="secret_code",
        title=title_line or f"Secret code — {clean[:60]}",
        prompt=clean, text=text, provider=provider,
        meta={"vibe": opt_clean, "style": style,
              "count_requested": count,
              "count_found": _numbered_count_before(text, ("tip",)),
              "model": model, "status": "draft",
              "note": "Secret code draft only — a fun code for friends, not real security; never use it for passwords, and include everyone who wants in."},
    )


def start_story_from_idea(
    db: Session,
    user: m.User,
    creation: m.AiCreation,
    idea_index: int = 0,
) -> dict:
    """Start a real story (story pipeline) from a generated idea.

    Uses the user's most recent world; creates one if they have none
    (world cap enforced the same way as POST /v1/worlds). The story
    lands at stage 'idea' with a version-1 snapshot, exactly like
    POST /v1/worlds/{id}/stories.
    """
    plans.require_feature(db, user, "story_ideas")
    plans.require_feature(db, user, "story_studio")
    if creation.kind != "story_idea":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Only a story idea creation can start a story",
        )
    ideas = (creation.meta or {}).get("ideas") or []
    if not ideas or not (0 <= idea_index < len(ideas)):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"idea_index must be between 0 and {max(0, len(ideas) - 1)}",
        )
    idea = ideas[idea_index]
    world = (
        db.query(m.World)
        .filter(m.World.user_id == user.id)
        .order_by(m.World.created_at.desc())
        .first()
    )
    if world is None:
        plans.require_feature(db, user, "world_maker")
        tier = plans.get_user_tier(db, user)
        limit = plans.limits_for_tier(tier).get("worlds")
        if limit is not None and limit <= 0:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your plan does not include worlds yet — upgrade to Starter ($5/mo) to start this story.",
            )
        world = m.World(
            user_id=user.id,
            name=f"{idea['title']} — World"[:200],
            description=f"World started from an AI story idea: {idea['logline']}",
            bible={},
            status="draft",
            canon_version=1,
        )
        db.add(world)
        db.flush()
    story = m.Story(
        user_id=user.id,
        world_id=world.id,
        title=idea["title"][:200],
        logline=idea["logline"],
        theme=(creation.meta or {}).get("genre"),
        synopsis=idea["logline"],
        stage="idea",
        current_version=1,
        content={"source": "ai_story_idea_generator", "creation_id": str(creation.id)},
        status="draft",
    )
    db.add(story)
    db.flush()
    db.add(m.StoryVersion(story_id=story.id, version=1, stage=story.stage,
                          content=story.content, note="created from AI story idea"))
    meta = dict(creation.meta or {})
    meta["started_story_id"] = str(story.id)
    meta["started_world_id"] = str(world.id)
    creation.meta = meta
    db.commit()
    db.refresh(story)
    return {
        "story_id": str(story.id),
        "world_id": str(world.id),
        "title": story.title,
        "stage": story.stage,
        "story_path": f"/stories/{story.id}/episodes",
    }


# ----------------------------------------------------------- profile picture
def _preference_row(db: Session, user: m.User) -> m.UserPreference | None:
    return db.query(m.UserPreference).filter(m.UserPreference.user_id == user.id).first()


def profile_picture_state(db: Session, user: m.User) -> dict:
    row = _preference_row(db, user)
    creation_id = (row.preferences or {}).get("profile_picture_id") if row else None
    creation = None
    if creation_id:
        try:
            cid = uuid.UUID(str(creation_id))
        except (ValueError, TypeError):
            cid = None
        if cid is not None:
            found = (
                db.query(m.AiCreation)
                .filter(m.AiCreation.id == cid, m.AiCreation.user_id == user.id)
                .first()
            )
            creation = creation_out(found) if found else None
    return {"profile_picture": creation, "avatar_url": user.avatar_url}


def apply_profile_picture(db: Session, user: m.User, creation: m.AiCreation) -> dict:
    if creation.kind != "profile_pic" or not creation.image_bytes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Only a profile picture creation can be set as your profile picture",
        )
    row = _preference_row(db, user)
    if row is None:
        row = m.UserPreference(user_id=user.id, preferences={})
        db.add(row)
    prefs = dict(row.preferences or {})
    prefs["profile_picture_id"] = str(creation.id)
    row.preferences = prefs
    user.avatar_url = f"v1/makers/creations/{creation.id}/image"
    db.commit()
    return profile_picture_state(db, user)


__all__ = [
    "MAKERS", "CAPTION_PLATFORMS", "CAPTION_TONES", "STORY_GENRES",
    "NAME_CATEGORIES", "PROMPT_TARGETS",
    "POEM_FORMS", "POEM_CREATOR_FORMS", "POEM_MOODS",
    "RECIPE_CUISINES", "RECIPE_DIETS", "RECIPE_CREATOR_DIETS",
    "WORKOUT_GOALS", "WORKOUT_LEVELS", "WORKOUT_CREATOR_LEVELS",
    "WORKOUT_EQUIPMENT", "RESUME_STYLES", "RESUME_CREATOR_STYLES",
    "catalog", "usage_state", "creation_out", "own_creation",
    "generate_image", "generate_meme", "bake_meme_text",
    "generate_thumbnail", "generate_book_cover",
    "bake_thumbnail_title", "bake_book_cover_text",
    "generate_coloring_page", "generate_flyer", "generate_business_card",
    "bake_flyer_text", "bake_business_card_text",
    "generate_greeting_card", "bake_greeting_card_text",
    "generate_tattoo_design", "generate_interior_design",
    "generate_pet_portrait",
    "generate_ringtone", "generate_names", "generate_prompt_enhance",
    "generate_poem", "generate_recipe",
    "generate_workout_plan", "generate_resume",
    "generate_caption", "generate_story_ideas", "start_story_from_idea",
    "generate_dream_journal", "generate_presentation",
    "generate_social_calendar", "generate_comic_page",
    "generate_meal_planner", "generate_travel_plan",
    "generate_gift_ideas", "generate_bedtime_story",
    "generate_affirmation", "generate_joke", "generate_cosmic_reading",
    "generate_movie_poster", "generate_album_cover",
    "generate_quiz_trivia", "generate_riddle", "generate_speech",
    "generate_product_description", "generate_voice_lines",
    "generate_cover_letter", "generate_email_writer",
    "generate_story_blurb", "generate_workout_playlist",
    "generate_trading_card",
    "generate_thank_you_note", "generate_invitation",
    "generate_social_bio", "generate_username_gen",
    "generate_chapter_outline", "generate_dialogue_scene",
    "generate_apology_letter", "generate_congrats_message",
    "generate_welcome_message", "generate_event_description",
    "generate_character_backstory", "generate_world_lore",
    "generate_farewell_message", "generate_get_well_message",
    "generate_holiday_greeting", "generate_review_helper",
    "generate_faq_generator", "generate_mission_statement",
    "generate_slogan_tagline", "generate_birthday_message",
    "generate_study_flashcards", "generate_packing_list",
    "generate_habit_plan", "generate_newsletter_draft",
    "generate_interview_prep", "generate_pros_cons",
    "generate_movie_picker", "generate_meeting_agenda",
    "generate_elevator_pitch", "generate_icebreaker",
    "generate_book_picker", "generate_study_plan",
    "generate_date_ideas", "generate_scavenger_hunt",
    "generate_magic_spell", "generate_ad_copy",
    "generate_magic_item", "generate_video_script",
    "generate_podcast_outline", "generate_journal_prompts",
    "generate_lesson_plan", "generate_quest_maker",
    "generate_press_release", "generate_debate_prep",
    "generate_wedding_vows", "generate_garden_plan",
    "generate_comic_script", "generate_vocabulary_builder",
    "generate_grant_proposal", "generate_book_club",
    "generate_pet_care_plan", "generate_puzzle_maker",
    "generate_tongue_twister", "generate_time_capsule",
    "generate_bucket_list", "generate_meditation",
    "generate_magic_trick", "generate_board_game",
    "generate_hashtag_gen", "generate_fundraiser",
    "generate_business_plan", "generate_coding_challenge",
    "generate_phrasebook", "generate_science_experiment",
    "generate_art_challenge", "generate_dance_routine",
    "generate_craft_project", "generate_superhero",
    "generate_mocktail", "generate_fortune_cookie",
    "generate_camping_guide", "generate_compliment",
    "generate_picnic_plan", "generate_stargazing",
    "generate_photo_challenge", "generate_kindness_challenge",
    "generate_karaoke_night", "generate_puppet_show",
    "generate_party_plan", "generate_campfire_story",
    "generate_treasure_map", "generate_robot_design",
    "generate_game_night", "generate_lullaby",
    "generate_talent_show", "generate_sleepover_plan",
    "generate_snow_day_plan", "generate_treehouse_design",
    "generate_secret_handshake", "generate_parade_plan",
    "generate_beach_day_plan", "generate_blanket_fort",
    "generate_lemonade_stand", "generate_kite_design",
    "generate_rain_day_plan", "generate_club_rules",
    "generate_snow_globe", "generate_paper_airplane",
    "generate_fortune_teller", "generate_magic_potion",
    "generate_dragon_egg", "generate_secret_code",
    "BOOK_VIBES", "STUDY_PACES", "DATE_STYLES",
    "HUNT_STYLES", "SPELL_SCHOOLS", "AD_TONES",
    "ITEM_RARITIES", "VIDEO_FORMATS", "PODCAST_STYLES",
    "JOURNAL_STYLES", "LESSON_STYLES", "QUEST_STYLES",
    "PRESS_TONES", "DEBATE_STYLES", "VOWS_STYLES",
    "GARDEN_STYLES", "COMIC_SCRIPT_STYLES", "VOCAB_STYLES",
    "GRANT_STYLES", "BOOK_CLUB_STYLES", "PET_CARE_STYLES",
    "PUZZLE_STYLES", "TONGUE_STYLES", "CAPSULE_STYLES",
    "BUCKET_STYLES", "MEDITATION_STYLES", "TRICK_STYLES",
    "BOARD_STYLES", "HASHTAG_STYLES", "FUNDRAISER_STYLES",
    "BUSINESS_PLAN_STYLES", "CODING_CHALLENGE_STYLES",
    "PHRASEBOOK_STYLES", "SCIENCE_EXPERIMENT_STYLES",
    "ART_CHALLENGE_STYLES", "DANCE_ROUTINE_STYLES",
    "CRAFT_PROJECT_STYLES", "SUPERHERO_STYLES",
    "MOCKTAIL_STYLES", "FORTUNE_COOKIE_STYLES",
    "CAMPING_GUIDE_STYLES", "COMPLIMENT_STYLES",
    "PICNIC_PLAN_STYLES", "STARGAZING_STYLES",
    "PHOTO_CHALLENGE_STYLES", "KINDNESS_CHALLENGE_STYLES",
    "KARAOKE_NIGHT_STYLES", "PUPPET_SHOW_STYLES",
    "PARTY_PLAN_STYLES", "CAMPFIRE_STORY_STYLES",
    "TREASURE_MAP_STYLES", "ROBOT_DESIGN_STYLES",
    "GAME_NIGHT_STYLES", "LULLABY_STYLES",
    "TALENT_SHOW_STYLES", "SLEEPOVER_PLAN_STYLES",
    "SNOW_DAY_PLAN_STYLES", "TREEHOUSE_DESIGN_STYLES",
    "SECRET_HANDSHAKE_STYLES", "PARADE_PLAN_STYLES",
    "BEACH_DAY_PLAN_STYLES", "BLANKET_FORT_STYLES",
    "LEMONADE_STAND_STYLES", "KITE_DESIGN_STYLES",
    "RAIN_DAY_PLAN_STYLES", "CLUB_RULES_STYLES",
    "SNOW_GLOBE_STYLES", "PAPER_AIRPLANE_STYLES",
    "FORTUNE_TELLER_STYLES", "MAGIC_POTION_STYLES",
    "DRAGON_EGG_STYLES", "SECRET_CODE_STYLES",
    "SLOGAN_STYLES", "BIRTHDAY_TONES", "FLASHCARD_LEVELS",
    "PACKING_STYLES", "HABIT_PACES", "HABIT_DURATIONS",
    "NEWSLETTER_TONES", "NEWSLETTER_LENGTHS",
    "FAREWELL_TONES", "FAREWELL_LENGTHS", "GET_WELL_TONES",
    "HOLIDAY_KINDS", "HOLIDAY_TONES", "REVIEW_TONES",
    "REVIEW_LENGTHS", "FAQ_STYLES", "MISSION_STYLES",
    "APOLOGY_TONES", "APOLOGY_LENGTHS", "CONGRATS_OCCASIONS",
    "CONGRATS_TONES", "WELCOME_AUDIENCES", "WELCOME_TONES",
    "EVENT_STYLES", "EVENT_LENGTHS", "BACKSTORY_STYLES",
    "BACKSTORY_LENGTHS", "LORE_TYPES", "LORE_STYLES",
    "THANK_YOU_TONES", "INVITE_OCCASIONS", "INVITE_STYLES",
    "BIO_PLATFORMS", "BIO_TONES", "USERNAME_STYLES",
    "OUTLINE_STYLES", "DIALOGUE_MOODS", "DIALOGUE_LENGTHS",
    "COVER_LETTER_TONES", "EMAIL_TONES", "BLURB_STYLES",
    "PLAYLIST_GENRES", "PLAYLIST_ENERGIES", "CARD_RARITIES",
    "AFFIRMATION_THEMES", "JOKE_STYLES", "JOKE_CREATOR_STYLES",
    "COSMIC_SIGNS", "COSMIC_FOCUSES", "COSMIC_TIMEFRAMES",
    "QUIZ_DIFFICULTIES", "QUIZ_FORMATS", "RIDDLE_STYLES",
    "SPEECH_OCCASIONS", "SPEECH_TONES", "SPEECH_LENGTHS",
    "PRODUCT_PLATFORMS", "PRODUCT_TONES", "VOICE_LINE_MOODS",
    "TRAVEL_PACES", "GIFT_OCCASIONS", "GIFT_BUDGETS",
    "BEDTIME_AGE_GROUPS", "BEDTIME_MOODS", "BEDTIME_LENGTHS",
    "DREAM_LENSES", "DREAM_CREATOR_LENSES", "DREAM_MOODS",
    "PRESENTATION_AUDIENCES", "SOCIAL_PLATFORMS", "SOCIAL_GOALS",
    "TEXT_DOWNLOAD_KINDS",
    "profile_picture_state", "apply_profile_picture",
    "generations_today", "generation_cap",
]
