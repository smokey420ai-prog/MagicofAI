"""Free image + video providers/tools (Dec 23, 2026 7:10 PM EST,
James: "Get me image and video providers and tools for my app").

Genuinely free lanes only — no paid/trial-only/card-gated providers,
no Groq/SambaNova, skipped Pexels/NVIDIA/Freesound/DeepL not pushed,
Pixabay stored key rejected (fresh key only if James chooses).

Generation router (existing, core/wallpapers._fetch_image):
  Cloudflare Workers AI FLUX.1 schnell (10,000 free Neurons/day;
  ~57-170 images/day at 512-1024px by step math; token+account in
  Vercel when configured; Free plan fails 429 past allowance, never
  bills) -> Pollinations Classic keyless (1 image/45s/IP, <=768px,
  small logo, best-effort; commercial use conditional on model
  licence — verify before commercial use) -> AI Horde anonymous
  queue (nsfw=False + censor; slow; prompts visible to volunteer
  workers; kudos give-back caution for paid services — fallback
  only, labelled).
Stock search (new, keyless): Openverse (anon 20/min, 200/day;
  license_type=commercial filter; per-item CC license + attribution;
  terms reserve future commercial fees), Wikimedia Commons
  (per-file CC/PD, attribution, descriptive User-Agent), NASA Image
  & Video Library (keyless; generally not US-copyrighted, credit
  NASA, no endorsement/logos, third-party items flagged), Internet
  Archive (keyless; per-item license varies — check before reuse).
Unsplash activates only with UNSPLASH_ACCESS_KEY in Vercel (existing
core/unsplash). Hugging Face Inference Providers: free accounts get
NO inference credits (checked Dec 2026) — rejected as a free lane;
HF Spaces remain directory launch/embed planets only. Stability /
Leonardo / Ideogram / Freepik APIs: paid or trial-gated for app
commercial use — rejected, not listed as free.
Video generation: no genuinely free photoreal text-to-video API
lane verified — never faked. Real video = stock search above +
in-app animated storyboard/Ken Burns/slideshow/caption/music/voice
WebM renderer (Starframe Cinema, labelled animated) + open-model
Spaces as directory launch/embed planets (Wan/LTX/Hunyuan/CogVideo/
Mochi class) with honest labels.
Safety: NSFW/face-swap/impersonation prompt blocks, safe-search
defaults, attribution/license shown per item, credits shown first
and charged on success only, owner free, owner-spend gate on any
paid lane (none enabled).
"""
from __future__ import annotations

import re
import time
import urllib.parse

import httpx

from core.config import env_or_setting

_UA = {"User-Agent": "MagicOfAI-Multiverse/1.0 "
                     "(https://magic-of-ai-ai-open-world.vercel.app; "
                     "free stock search with attribution)"}
_CACHE: dict[str, tuple[float, dict]] = {}
_CACHE_TTL = 900

_BLOCKED = re.compile(
    r"\b(nsfw|nude|naked|porn|erotic|face[- ]?swap|deepfake|"
    r"undress|sexual|explicit)\b", re.I)


def prompt_blocked(prompt: str) -> bool:
    return bool(_BLOCKED.search(prompt or ""))


def _configured(env: str) -> bool:
    return bool((env_or_setting(env) or "").strip())


def provider_matrix() -> list[dict]:
    cf = _configured("CLOUDFLARE_API_TOKEN") and \
        _configured("CLOUDFLARE_ACCOUNT_ID")
    unsplash = _configured("UNSPLASH_ACCESS_KEY")
    return [
        {"provider": "cloudflare_workers_ai", "kind": "image_generate",
         "free_limits": "10,000 Neurons/day free; FLUX.1 schnell "
                        "~57-170 images/day by size/steps; past "
                        "allowance Free plan 429s, never bills",
         "commercial": "Workers AI terms + FLUX.1 schnell licence; "
                       "outputs usable in app with provider note",
         "key_needed": True, "env_names": ["CLOUDFLARE_API_TOKEN",
                                           "CLOUDFLARE_ACCOUNT_ID"],
         "status": "live" if cf else "key_pending",
         "note": "First generation lane when configured."},
        {"provider": "pollinations_classic", "kind": "image_generate",
         "free_limits": "Keyless: 1 image/45s/IP, <=768x768, small "
                        "logo, best-effort, public cache/feed",
         "commercial": "Conditional — model licences vary; verify "
                       "before commercial use (their terms)",
         "key_needed": False, "env_names": [],
         "status": "live_keyless",
         "note": "Second lane. Keyed Pollen/quests not purchased; "
                 "owner-spend gate."},
        {"provider": "ai_horde", "kind": "image_generate",
         "free_limits": "Anonymous queue (key 0000000000), lowest "
                        "priority, minutes-scale, may time out; "
                        "registered key = better priority",
         "commercial": "Open models (SD family) own licences; "
                       "prompts visible to volunteer workers; "
                       "kudos give-back caution for paid services",
         "key_needed": False, "env_names": ["AI_HORDE_API_KEY"],
         "status": "live_fallback_labelled",
         "note": "Fallback only, nsfw=False + censor enforced."},
        {"provider": "openverse", "kind": "stock_image_audio_search",
         "free_limits": "Anonymous 20/min burst, 200/day, page<=20; "
                        "free OAuth raises limits slightly",
         "commercial": "Per-item CC licence; we filter "
                       "license_type=commercial + show attribution; "
                       "terms reserve future commercial fees",
         "key_needed": False, "env_names": [],
         "status": "live_keyless", "note": "Made with Openverse."},
        {"provider": "wikimedia_commons", "kind": "stock_image_video_search",
         "free_limits": "Keyless MediaWiki API; descriptive "
                        "User-Agent; be polite, cache results",
         "commercial": "Per-file CC/public domain; attribution + "
                       "share-alike where licence requires",
         "key_needed": False, "env_names": [],
         "status": "live_keyless", "note": "WebM video + images."},
        {"provider": "nasa_library", "kind": "stock_image_video_search",
         "free_limits": "Keyless images-api.nasa.gov search",
         "commercial": "Generally not US-copyrighted; credit NASA, "
                       "no endorsement, no NASA logos; third-party "
                       "items flagged per item",
         "key_needed": False, "env_names": [],
         "status": "live_keyless", "note": "Space/science media."},
        {"provider": "internet_archive", "kind": "stock_video_image_search",
         "free_limits": "Keyless advancedsearch + metadata APIs",
         "commercial": "Per-item licence varies (many PD/CC) — "
                       "license shown, verify before reuse",
         "key_needed": False, "env_names": [],
         "status": "live_keyless", "note": "Public-domain film etc."},
        {"provider": "unsplash", "kind": "stock_image_search",
         "free_limits": "Demo 50 req/hr; production approval raises",
         "commercial": "Unsplash licence; attribution + download "
                       "tracking required by API terms",
         "key_needed": True, "env_names": ["UNSPLASH_ACCESS_KEY"],
         "status": "live" if unsplash else "key_pending",
         "note": "Activates when James pastes key into Vercel."},
        {"provider": "pixabay", "kind": "stock_image_video_search",
         "free_limits": "Free API with key",
         "commercial": "Pixabay licence",
         "key_needed": True, "env_names": ["PIXABAY_API_KEY"],
         "status": "rejected_stored_key",
         "note": "Stored key rejected Dec 21, 2026; fresh key only "
                 "if James chooses. Not called."},
        {"provider": "huggingface_inference", "kind": "image_video_generate",
         "free_limits": "Free accounts: NO inference credits "
                        "(checked Dec 2026); PRO $9/mo = $2 credits",
         "commercial": "Paid pass-through provider rates",
         "key_needed": True, "env_names": ["HF_TOKEN"],
         "status": "rejected_not_free",
         "note": "HF Spaces stay directory launch/embed planets; "
                 "ZeroGPU Spaces are not an app API lane."},
        {"provider": "stability_leonardo_ideogram_freepik",
         "kind": "image_generate",
         "free_limits": "Paid credits / trial-gated for app "
                        "commercial API use",
         "commercial": "Paid terms",
         "key_needed": True, "env_names": [],
         "status": "rejected_paid_or_trial",
         "note": "Not listed as free; owner-spend gate if James "
                 "ever approves a paid lane."},
        {"provider": "starframe_renderer", "kind": "video_render_in_app",
         "free_limits": "In-browser animated storyboard/Ken Burns/"
                        "slideshow/captions/music/voice WebM render",
         "commercial": "Your creations; stock inputs keep their "
                       "own licences/attribution",
         "key_needed": False, "env_names": [],
         "status": "live_in_app",
         "note": "Labelled animated — not photoreal GPU "
                 "text-to-video, never faked."},
        {"provider": "browser_cpu_canvas_webcodecs",
         "kind": "image_edit_video_render_cpu",
         "free_limits": "Your device CPU: Canvas 2D filters/collage/"
                        "poster, Ken Burns/slideshow/caption WebM via "
                        "Canvas captureStream + MediaRecorder, Web "
                        "Workers/WASM where bundled; presets Fast "
                        "480p/24, Balanced 720p/30, Quality 1080p/30",
         "commercial": "Your creations; inputs keep own licences",
         "key_needed": False, "env_names": [],
         "status": "live_in_app_cpu_powered",
         "note": "CPU-powered badge true here. No GPU required; "
                 "slower devices auto-drop a preset. FFmpeg.wasm/"
                 "ONNX WASM models queued only where size/licence "
                 "permit — not claimed bundled until shipped."},
        {"provider": "serverless_cloud_cpu",
         "kind": "systems_search_brain_quests",
         "free_limits": "Vercel serverless CPU + Neon free tier; "
                        "seeded generation, indexes/cache/shards, "
                        "batch jobs, payload budgets",
         "commercial": "App systems; provider APIs run their own "
                       "infra under their terms",
         "key_needed": False, "env_names": [],
         "status": "live_cpu_first",
         "note": "Brain Core #56 = CPU Compute Core. No GPU fleet, "
                 "no hardware, owner-spend gate."},
        {"provider": "open_video_model_spaces",
         "kind": "video_generate_launch_embed",
         "free_limits": "Community Spaces (Wan/LTX/Hunyuan/CogVideo/"
                        "Mochi class) queue/ZeroGPU limits vary",
         "commercial": "Per-model licence; verify before reuse",
         "key_needed": False, "env_names": [],
         "status": "directory_launch_embed_only",
         "note": "Inside as tool planets; launch/embed honesty, "
                 "not claimed as in-app API generation."},
    ]


def _get_json(url: str, timeout: float = 12) -> dict:
    r = httpx.get(url, headers=_UA, timeout=timeout,
                  follow_redirects=True)
    r.raise_for_status()
    return r.json()


def _openverse(q: str, limit: int) -> list[dict]:
    url = ("https://api.openverse.org/v1/images/?"
           + urllib.parse.urlencode({
               "q": q, "license_type": "commercial",
               "page_size": min(limit, 20), "filter_dead": "false"}))
    rows = []
    for e in _get_json(url).get("results", []):
        rows.append({
            "title": e.get("title") or "Openverse image",
            "url": e.get("foreign_landing_url") or e.get("url"),
            "media_url": e.get("url"), "thumbnail": e.get("thumbnail"),
            "provider": "openverse", "kind": "image",
            "license": (e.get("license") or "").upper(),
            "license_url": e.get("license_url"),
            "attribution": e.get("attribution") or
            f"\"{e.get('title')}\" by {e.get('creator')} via Openverse",
        })
    return rows


def _wikimedia(q: str, kind: str, limit: int) -> list[dict]:
    filetype = "video" if kind == "video" else "bitmap"
    params = {
        "action": "query", "generator": "search",
        "gsrsearch": f"{q} filetype:{filetype}", "gsrnamespace": "6",
        "gsrlimit": str(limit), "prop": "imageinfo",
        "iiprop": "url|size|mime|extmetadata",
        "iiextmetadatafilter": "LicenseShortName|Artist|LicenseUrl",
        "iiurlwidth": "640", "format": "json", "formatversion": "2",
    }
    url = ("https://commons.wikimedia.org/w/api.php?"
           + urllib.parse.urlencode(params))
    rows = []
    for page in _get_json(url).get("query", {}).get("pages", []):
        info = (page.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata") or {}
        artist = re.sub(r"<[^>]+>", "",
                        (meta.get("Artist") or {}).get("value", ""))
        rows.append({
            "title": (page.get("title") or "").replace("File:", ""),
            "url": info.get("descriptionurl") or info.get("url"),
            "media_url": info.get("url"),
            "thumbnail": info.get("thumburl"),
            "provider": "wikimedia_commons", "kind": kind,
            "license": (meta.get("LicenseShortName") or {}).get(
                "value", "see file page"),
            "license_url": (meta.get("LicenseUrl") or {}).get("value"),
            "attribution": f"{artist or 'Wikimedia Commons contributor'}"
                           " via Wikimedia Commons",
        })
    return rows


def _nasa(q: str, kind: str, limit: int) -> list[dict]:
    url = ("https://images-api.nasa.gov/search?"
           + urllib.parse.urlencode({
               "q": q, "media_type": kind, "page_size": limit}))
    rows = []
    items = _get_json(url).get("collection", {}).get("items", [])
    for item in items:
        data = (item.get("data") or [{}])[0]
        links = item.get("links") or []
        thumb = links[0].get("href") if links else None
        nasa_id = data.get("nasa_id", "")
        rows.append({
            "title": data.get("title") or "NASA media",
            "url": f"https://images.nasa.gov/details/{nasa_id}",
            "media_url": thumb, "thumbnail": thumb,
            "provider": "nasa_library", "kind": kind,
            "license": "NASA media guidelines (generally not "
                       "US-copyrighted; check item)",
            "license_url": "https://www.nasa.gov/nasa-brand-center/"
                           "images-and-media/",
            "attribution": f"Credit: {data.get('center') or 'NASA'}"
                           " — no NASA endorsement implied",
            "snippet": (data.get("description") or "")[:300],
        })
    return rows


def _archive(q: str, kind: str, limit: int) -> list[dict]:
    mediatype = "movies" if kind == "video" else "image"
    query = f'({q}) AND mediatype:{mediatype}'
    params = [("q", query), ("rows", str(limit)), ("output", "json"),
              ("fl[]", "identifier"), ("fl[]", "title"),
              ("fl[]", "licenseurl"), ("fl[]", "creator"),
              ("fl[]", "year")]
    url = ("https://archive.org/advancedsearch.php?"
           + urllib.parse.urlencode(params))
    rows = []
    docs = _get_json(url).get("response", {}).get("docs", [])
    for d in docs:
        ident = d.get("identifier", "")
        rows.append({
            "title": d.get("title") or ident,
            "url": f"https://archive.org/details/{ident}",
            "media_url": f"https://archive.org/details/{ident}",
            "thumbnail": f"https://archive.org/services/img/{ident}",
            "provider": "internet_archive", "kind": kind,
            "license": d.get("licenseurl") or
            "Per-item licence — verify on item page before reuse",
            "license_url": d.get("licenseurl"),
            "attribution": f"{d.get('creator') or 'Internet Archive'}"
                           " via Internet Archive",
        })
    return rows


def _unsplash(q: str, limit: int) -> list[dict]:
    from core import unsplash as _un
    if not _un.unsplash_configured():
        return []
    rows = []
    for p in _un.search_photos(q, per_page=min(limit, 20)):
        rows.append({
            "title": p.get("description") or "Unsplash photo",
            "url": p.get("photo_page_url"), "media_url": p.get("regular_url"),
            "thumbnail": p.get("thumb_url") or p.get("small_url"),
            "provider": "unsplash", "kind": "image",
            "license": "Unsplash licence",
            "license_url": "https://unsplash.com/license",
            "attribution": p.get("attribution") or
            "Photo via Unsplash (attribution required)",
        })
    return rows


def stock_search(q: str, kind: str = "image",
                 limit: int = 12) -> dict:
    """Keyless stock fan-out with per-provider honest errors.
    Cached 15 min in-process to respect anonymous quotas."""
    kind = "video" if kind == "video" else "image"
    q = (q or "").strip()[:200]
    if not q:
        return {"results": [], "errors": {}, "kind": kind}
    cache_key = f"{kind}:{q.lower()}:{limit}"
    hit = _CACHE.get(cache_key)
    if hit and time.time() - hit[0] < _CACHE_TTL:
        return hit[1]
    lanes = [("wikimedia_commons", _wikimedia),
             ("nasa_library", _nasa),
             ("internet_archive", _archive)]
    if kind == "image":
        lanes.insert(0, ("openverse", lambda qq, kk, ll: _openverse(qq, ll)))
        lanes.append(("unsplash", lambda qq, kk, ll: _unsplash(qq, ll)))
    results: list[dict] = []
    errors: dict[str, str] = {}
    per_lane = max(3, limit // 2)
    for name, fn in lanes:
        try:
            results.extend(fn(q, kind, per_lane))
        except Exception as exc:  # noqa: BLE001 - labelled per lane
            errors[name] = f"{type(exc).__name__}: {str(exc)[:160]}"
    seen: set[str] = set()
    deduped = []
    for r in results:
        key = (r.get("media_url") or r.get("url") or "").lower()
        if key and key not in seen:
            seen.add(key)
            deduped.append(r)
    out = {"results": deduped[:limit * 2], "errors": errors,
           "kind": kind, "query": q,
           "note": "Free stock lanes (keyless unless noted). Every "
                   "item shows licence + attribution — keep the "
                   "credit when you publish. Safe-search family "
                   "defaults; report anything inappropriate."}
    _CACHE[cache_key] = (time.time(), out)
    return out
