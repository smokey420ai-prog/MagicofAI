"""Free AI / data tools (Cycle 4, Dec 20, 2026 — owner: "add free AI
tools as many as you can find for free and connect them to everything").

Single source of truth: catalog, router, KeyForge, key registry and
config all read TOOLS. Spend-safe by construction:
- keyless tools call fixed public endpoints only (no user-supplied URL,
  so no SSRF), with timeouts and response caps;
- key_pending tools do nothing until James adds the free key in Vercel
  env (never chat) — honest "not configured", never faked;
- catalog_only / rejected entries are NEVER routed (non-commercial
  terms, real-name gates, or no free tier — researched Dec 20, 2026).
Groq/SambaNova/NVIDIA/Pexels/Freesound/DeepL stay out per owner rule.
"""
from __future__ import annotations

import re
import xml.etree.ElementTree as ET

import httpx

from .config import env_or_setting
from .tool_wiring import surfaces_for

# id, display, category, access, env_var, free_limits, caution, docs_url,
# connected_to (surfaces that can call it through /v1/free-tools/invoke
# or the research chain)
TOOLS = [
    # --- keyless, live now -------------------------------------------
    ("mymemory_translate", "MyMemory Translate", "language", "keyless", "",
     "5,000 chars/day anonymous (500 bytes/lookup); no signup",
     "Commercial terms not stated — fallback translator, labelled.",
     "https://mymemory.translated.net/doc/usagelimits.php",
     ["gody", "studios", "companions", "tools"]),
    ("languagetool_check", "LanguageTool Grammar Check", "language",
     "keyless", "", "Public API free, rate-limited, 20KB/request",
     "Public endpoint fair-use; premium rules need a key (not bought).",
     "https://languagetool.org/http-api/",
     ["gody", "studios", "tools", "workforce"]),
    ("wikipedia", "Wikipedia Summary + Search", "knowledge", "keyless", "",
     "Free, CC BY-SA, no key", "Attribution: Wikipedia CC BY-SA.",
     "https://en.wikipedia.org/api/rest_v1/",
     ["gody", "brain", "research", "workforce", "tools"]),
    ("wikidata", "Wikidata Entity Search", "knowledge", "keyless", "",
     "Free, CC0, no key", "",
     "https://www.wikidata.org/w/api.php",
     ["brain", "research", "tools"]),
    ("duckduckgo_answers", "DuckDuckGo Instant Answers", "knowledge",
     "keyless", "", "Free instant-answer API, no key",
     "Instant answers only, not full web search.",
     "https://duckduckgo.com/api",
     ["gody", "brain", "research", "workforce"]),
    ("dictionary", "Free Dictionary (dictionaryapi.dev)", "language",
     "keyless", "", "Free, no key, English entries + phonetics", "",
     "https://dictionaryapi.dev/",
     ["gody", "studios", "tools"]),
    ("openlibrary", "Open Library Book Search", "knowledge", "keyless", "",
     "Free, no key (Internet Archive)", "",
     "https://openlibrary.org/developers/api",
     ["studios", "tools", "research"]),
    ("crossref", "Crossref Scholarly Works", "research", "keyless", "",
     "Free, no key, polite pool", "",
     "https://api.crossref.org/",
     ["brain", "research", "workforce"]),
    ("semantic_scholar", "Semantic Scholar Paper Search", "research",
     "keyless", "SEMANTIC_SCHOLAR_API_KEY", "Free Graph API, shared rate limit without key",
     "Optional free key raises limits (SEMANTIC_SCHOLAR_API_KEY).",
     "https://api.semanticscholar.org/graph/v1",
     ["brain", "research", "workforce"]),
    ("arxiv", "arXiv Paper Search", "research", "keyless", "",
     "Free, no key, 3s between calls fair-use", "",
     "https://export.arxiv.org/api/query",
     ["brain", "research", "workforce"]),
    ("frankfurter_fx", "Frankfurter FX Rates (ECB)", "data", "keyless", "",
     "Free, no key, ECB reference rates", "Reference rates, not trading.",
     "https://api.frankfurter.app/",
     ["crypto", "tools", "finance_watch"]),
    # --- key-pending: free signup by James, key into Vercel env ------
    ("imagga_tags", "Imagga Image Tagging", "vision", "key_pending",
     "IMAGGA_API_KEY", "Free plan 100 req/mo, attribution required",
     "Attribution 'Powered by Imagga' on free plan.",
     "https://imagga.com/auto-tagging-demo",
     ["studios", "vision", "tools"]),
    ("removebg", "remove.bg Background Removal", "vision", "key_pending",
     "REMOVEBG_API_KEY", "Free 50 preview calls/mo",
     "Free previews are low-res; full-res is paid (never bought).",
     "https://www.remove.bg/api",
     ["studios", "avatar", "tools"]),
    ("photoroom_sandbox", "Photoroom Background Removal (sandbox)",
     "vision", "key_pending", "PHOTOROOM_API_KEY",
     "Sandbox key free 1,000 calls/mo, watermarked",
     "Sandbox results watermarked — preview only, labelled.",
     "https://www.photoroom.com/api",
     ["studios", "tools"]),
    ("voicerss_tts", "VoiceRSS Text-to-Speech", "voice", "key_pending",
     "VOICERSS_API_KEY", "Free plan 350 req/day, 40+ languages",
     "Fallback voice only; Gody voice stays license-gated ElevenLabs.",
     "https://www.voicerss.org/api/",
     ["voice", "companions", "tools"]),
    ("brave_search", "Brave Search API", "research", "key_pending",
     "BRAVE_SEARCH_API_KEY", "No free plan: $5/mo credit (~1,000 searches), card required, verified Dec 21, 2026",
     "Prepaid credits: keep prepay at $0 to use only monthly credit, never top up; fallback only.",
     "https://brave.com/search/api/",
     ["brain", "research", "workforce"]),
    ("llamaparse", "LlamaParse Document Parsing", "documents",
     "key_pending", "LLAMAPARSE_API_KEY",
     "Free tier daily page allowance, no card",
     "Verify allowance at signup; OCR.space stays primary.",
     "https://www.llamaindex.ai/llamaparse",
     ["rag", "tools", "workforce"]),
    # --- catalog only / rejected: NEVER routed ------------------------
    ("open_meteo", "Open-Meteo Weather (non-commercial)", "data",
     "catalog_only", "OPEN_METEO_API_KEY",
     "Keyless free API is NON-COMMERCIAL only (10k calls/day)",
     "Paid app = commercial: not routed. OpenWeather stays weather.",
     "https://open-meteo.com/en/terms", []),
    ("modelscope", "ModelScope API-Inference (non-commercial)", "model",
     "catalog_only", "MODELSCOPE_API_KEY",
     "Free Magicube credits but non-commercial + Alibaba real-name gate",
     "Not routed: non-commercial terms + real-name verification.",
     "https://modelscope.cn/docs/model-service/API-Inference/intro", []),
    ("chutes", "Chutes.ai (no free tier)", "model", "rejected",
     "CHUTES_API_KEY",
     "REJECTED Dec 20, 2026: free tier ended Mar 2026, top-up required",
     "Never routed; slot only so it is not re-researched.",
     "https://chutes.ai/pricing", []),
    # --- Cycle 5 keyless, live now ------------------------------------
    ("nominatim_geocode", "OpenStreetMap Nominatim Geocode", "maps",
     "keyless", "", "Free public server, max 1 req/sec whole app, no key",
     "ODbL: credit OpenStreetMap; moderate user-triggered use only, "
     "no autocomplete/bulk; Geoapify key is the scale path.",
     "https://operations.osmfoundation.org/policies/nominatim/",
     ["gody", "tools", "studios", "promo"]),
    ("nager_holidays", "Nager.Date Public Holidays", "calendar",
     "keyless", "", "Free, no key, no stated rate limit",
     "Commercial terms not stated — labelled; v3 API EOL Jan 31, 2027, "
     "migrate to v4 before then.",
     "https://date.nager.at/Api", ["promo", "tools", "gody", "workforce"]),
    ("open_food_facts", "Open Food Facts Nutrition Lookup", "health",
     "keyless", "", "Free, no key, ~15 product reads/min per IP",
     "ODbL: credit Open Food Facts; images CC BY-SA.",
     "https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/",
     ["gody", "tools", "studios"]),
    ("pubmed_search", "PubMed Biomedical Search (NCBI)", "research",
     "keyless", "", "Free E-utilities, no key (3 req/sec keyless)",
     "US government data; abstracts keep publisher copyright.",
     "https://www.ncbi.nlm.nih.gov/books/NBK25501/",
     ["brain", "research", "gody", "tools"]),
    ("openalex_works", "OpenAlex Scholarly Works", "research",
     "keyless", "OPENALEX_API_KEY", "Free, CC0 data; keyless shares a daily IP budget (429 when used up)",
     "Optional free key (OPENALEX_API_KEY) gives own budget; cite originals.",
     "https://docs.openalex.org/", ["brain", "research", "workforce", "tools"]),
    ("hackernews_search", "Hacker News Search (Algolia)", "knowledge",
     "keyless", "", "Free, no key",
     "Community posts — verify before trusting.",
     "https://hn.algolia.com/api", ["brain", "research", "gody", "tools"]),
    ("stackexchange_search", "Stack Exchange / Stack Overflow Search",
     "code", "keyless", "", "Free, no key, ~300 req/day per IP keyless",
     "Content CC BY-SA: attribution + share-alike.",
     "https://api.stackexchange.com/docs",
     ["workforce", "coding", "gody", "tools"]),
    ("npm_package_search", "npm Package Search", "code", "keyless", "",
     "Free registry search, no key", "Each package keeps its own license.",
     "https://github.com/npm/registry/blob/main/docs/REGISTRY-API.md",
     ["workforce", "coding", "tools"]),
    ("pypi_package", "PyPI Package Lookup", "code", "keyless", "",
     "Free JSON API, no key", "Each package keeps its own license.",
     "https://docs.pypi.org/api/json/", ["workforce", "coding", "tools"]),
    ("qr_code", "QR Code Generator (goQR.me)", "utilities", "keyless", "",
     "Free, no key, commercial use allowed, small-scale API",
     "No SLA; static codes only (dynamic codes are paid, never bought).",
     "https://goqr.me/api/", ["promo", "share", "tools", "studios"]),
    ("color_palette", "The Color API Palette + Schemes", "design",
     "keyless", "", "Free, no key", "",
     "https://www.thecolorapi.com/", ["studios", "tools", "gody"]),
    ("iconify_search", "Iconify Icon Search", "design", "keyless", "",
     "Free API, no key",
     "Each icon set keeps its own license — check before shipping.",
     "https://iconify.design/docs/api/", ["studios", "tools"]),
    ("sunrise_sunset", "Sunrise-Sunset Times", "data", "keyless", "",
     "Free, no key", "Attribution to sunrise-sunset.org requested.",
     "https://sunrise-sunset.org/api", ["tools", "gody", "studios"]),
    ("usgs_earthquakes", "USGS Earthquake Feed", "data", "keyless", "",
     "Free, no key, US government public data", "",
     "https://earthquake.usgs.gov/fdsnws/event/1/",
     ["gody", "tools", "brain"]),
    ("openfda_drug", "openFDA Drug Label Search", "health", "keyless", "",
     "Free, no key (240 req/min keyless), US government data",
     "Reference only — not medical advice.",
     "https://open.fda.gov/apis/", ["gody", "tools", "research"]),
    ("musicbrainz_search", "MusicBrainz Artist/Recording Search", "music",
     "keyless", "", "Free, no key, 1 req/sec",
     "Core data CC0; credit MusicBrainz.",
     "https://musicbrainz.org/doc/MusicBrainz_API",
     ["studios", "music", "tools", "gody"]),
    ("tvmaze_search", "TVmaze Show Search", "media", "keyless", "",
     "Free, no key", "CC BY-SA: attribution + share-alike.",
     "https://www.tvmaze.com/api", ["studios", "tools", "gody"]),
    ("openverse_media", "Openverse CC Media Search", "media", "keyless",
     "", "Free anonymous 20/min, 200/day; commercial-license filter on",
     "Per-item CC license: keep attribution; Openverse does not verify "
     "licenses. Made with Openverse.",
     "https://docs.openverse.org/", ["studios", "promo", "tools"]),
    ("purgomalum_filter", "PurgoMalum Profanity Filter", "moderation",
     "keyless", "", "Free, no key",
     "Word-list filter only — a first pass, not full moderation.",
     "https://www.purgomalum.com/", ["social", "gody", "tools", "workforce"]),
    ("local_text_nlp", "Local Text NLP (sentiment/readability/keywords)",
     "language", "keyless", "",
     "Runs in-app, own code, no network, no key, no limits",
     "Lexicon/heuristic scores — labelled estimates, not a model.",
     "", ["gody", "studios", "tools", "workforce", "brain"]),
    ("stooq_quote", "Stooq Market Quote (bot-walled)", "data",
     "catalog_only", "STOOQ_API_KEY",
     "REJECTED Dec 20, 2026 live check: quote endpoint 404 and site "
     "behind JS bot verification",
     "Never routed; Alpha Vantage/CoinGecko/mempool cover markets.",
     "https://stooq.com/", []),
    ("mempool_bitcoin", "mempool.space Bitcoin Fees + Price", "crypto",
     "keyless", "", "Free public API, no key",
     "Reference data, not trading advice.",
     "https://mempool.space/docs/api/rest",
     ["crypto", "finance_watch", "tools"]),
    ("internet_archive_search", "Internet Archive Search", "knowledge",
     "keyless", "", "Free, no key",
     "Per-item rights vary — check before reuse.",
     "https://archive.org/developers/", ["studios", "research", "tools"]),
    ("gbif_species", "GBIF Species Search", "data", "keyless", "",
     "Free, no key, CC-licensed occurrence/species data",
     "Credit GBIF and dataset publishers.",
     "https://www.gbif.org/developer/summary",
     ["gody", "tools", "research"]),
    # --- Cycle 5 key-pending free signups ------------------------------
    ("nasa_apod", "NASA Astronomy Picture of the Day", "media",
     "key_pending", "NASA_API_KEY",
     "Free key 1,000 req/hour; NASA content generally public domain",
     "Legacy APOD endpoint retired Dec 2026 — adapter uses the new "
     "science.nasa.gov endpoint; verify with James's key.",
     "https://api.nasa.gov/", ["studios", "gody", "tools", "promo"]),
    ("openaq_air", "OpenAQ Air Quality Locations", "data", "key_pending",
     "OPENAQ_API_KEY", "Free key required for v3 API",
     "Data CC BY: credit OpenAQ + original providers.",
     "https://docs.openaq.org/", ["gody", "tools", "brain"]),
    ("usda_fooddata", "USDA FoodData Central Nutrition", "health",
     "key_pending", "USDA_FOODDATA_API_KEY",
     "Free api.data.gov key, 1,000 req/hour, public-domain data",
     "Reference nutrition data — not medical advice.",
     "https://fdc.nal.usda.gov/api-guide.html", ["gody", "tools", "studios"]),
    # --- Cycle 5 catalog only / rejected: NEVER routed -----------------
    ("ip_api_geo", "ip-api.com IP Geolocation (non-commercial)", "data",
     "catalog_only", "IP_API_KEY",
     "Free endpoint non-commercial only, HTTP only, 45/min",
     "Paid app = commercial: not routed.",
     "https://ip-api.com/docs/legal", []),
    ("osrm_demo", "OSRM Routing Demo Server (testing only)", "maps",
     "catalog_only", "OSRM_API_KEY",
     "Free demo server for testing only; self-host for real use",
     "Not routed: demo terms. Geoapify key is the routing path.",
     "https://router.project-osrm.org/", []),
    ("giphy_search", "GIPHY GIF Search (content rights unclear)", "media",
     "catalog_only", "GIPHY_API_KEY",
     "Free beta key 100 calls/hour, Powered-by mark required",
     "GIFs carry third-party IP; personal/non-commercial posture — "
     "not routed in a paid app.",
     "https://developers.giphy.com/docs/api/", []),
    ("tenor_gif", "Tenor GIF API (shut down)", "media", "rejected",
     "TENOR_API_KEY",
     "REJECTED: Google shut the Tenor API down Jun 30, 2026",
     "Never routed; slot only so it is not re-researched.",
     "https://developers.google.com/tenor", []),
    ("perspective_api", "Perspective API Toxicity (sunsetting)",
     "moderation", "rejected", "PERSPECTIVE_API_KEY",
     "REJECTED: service ends after 2026; access requests closed Feb 2026",
     "Never routed; PurgoMalum + Sightengine key cover moderation.",
     "https://support.perspectiveapi.com/s/about-the-api-faqs", []),
    ("rest_countries", "REST Countries (keyed, eval free tier)", "data",
     "catalog_only", "REST_COUNTRIES_API_KEY",
     "v3.1 keyless retired; v5 key, free tier evaluation/personal",
     "Not routed in a paid app on eval terms.",
     "https://restcountries.com/", []),
    ("libretranslate_hosted", "LibreTranslate Hosted (paid key)", "language",
     "catalog_only", "LIBRETRANSLATE_API_KEY",
     "Hosted API needs paid key (no free keys); software AGPL self-host",
     "Not routed: no free hosted tier; cloud-only rule blocks self-host.",
     "https://docs.libretranslate.com/", []),
    ("fred_economic", "FRED Economic Data (AI/caching terms)", "data",
     "catalog_only", "FRED_API_KEY",
     "Free key, but terms forbid AI training use + caching; many series "
     "third-party copyrighted",
     "Not routed into an AI app on those terms.",
     "https://fred.stlouisfed.org/docs/api/terms_of_use.html", []),
    ("rawg_games", "RAWG Games Database (conflicting terms)", "media",
     "catalog_only", "RAWG_API_KEY",
     "Free 20k req/mo; plan card says non-commercial, API terms allow "
     "small commercial use — conflicting",
     "Not routed until RAWG confirms commercial use in writing.",
     "https://rawg.io/tos_api", []),
    # --- Dec 20 late: more keyless AI/data tools, brain-routed -------
    ("datamuse_words", "Datamuse Word Finder (rhymes/synonyms)", "language", "keyless", "", "Free, no key until 2027, 100k req/day", "Word data from the Datamuse API; describe customer-facing use to Datamuse, add free key before 2027.", "https://www.datamuse.com/api/", ["gody", "studios", "tools", "brain"]),
    ("gutendex_books", "Gutendex Project Gutenberg Books", "knowledge", "keyless", "", "Free, no key, public-domain catalogue", "Community-run, no SLA; books public domain in the US.", "https://gutendex.com/", ["studios", "research", "tools", "gody"]),
    ("poetrydb_poems", "PoetryDB Public-Domain Poems", "knowledge", "keyless", "", "Free, no key", "Mostly public-domain poets; check author dates before reuse.", "https://poetrydb.org/", ["studios", "tools", "gody"]),
    ("europe_pmc", "Europe PMC Life-Science Search", "research", "keyless", "", "Free public REST API, no key", "Abstracts keep publisher rights; cite originals.", "https://dev.europepmc.org/RestfulWebService", ["brain", "research", "gody", "tools"]),
    ("clinical_trials", "ClinicalTrials.gov Study Search", "health", "keyless", "", "Free US NLM API, no key", "Reference only, not medical advice; never send personal health details.", "https://clinicaltrials.gov/data-api/api", ["research", "gody", "tools"]),
    ("nws_weather", "National Weather Service Forecast + Alerts", "data", "keyless", "", "Free US government open data, no key, US only", "Descriptive User-Agent required; reasonable rate limits.", "https://www.weather.gov/documentation/services-web-API", ["gody", "tools", "brain", "promo"]),
    ("census_geocoder", "US Census Address Geocoder", "maps", "keyless", "", "Free, no key, US addresses only", "Street addresses only; pair with NWS for US forecasts.", "https://geocoding.geo.census.gov/geocoder/", ["gody", "tools", "promo"]),
    ("itunes_search", "Apple iTunes/App Store Search", "media", "keyless", "", "Free, no key, about 20 calls/min", "Catalogue metadata only; artwork rights stay with rights holders.", "https://affiliate.itunes.apple.com/resources/documentation/itunes-store-web-service-search-api/", ["studios", "music", "tools", "promo"]),
    ("anilist_search", "AniList Anime/Manga Search", "media", "keyless", "", "Free public GraphQL, no key, about 30-90 req/min", "Metadata only; cover art rights stay with rights holders.", "https://docs.anilist.co/", ["studios", "tools", "gody"]),
    ("crates_search", "crates.io Rust Package Search", "code", "keyless", "", "Free, no key", "Each crate keeps its own license.", "https://crates.io/data-access", ["workforce", "coding", "tools"]),
    ("rubygems_search", "RubyGems Package Search", "code", "keyless", "", "Free, no key", "Each gem keeps its own license.", "https://guides.rubygems.org/rubygems-org-api/", ["workforce", "coding", "tools"]),
    ("packagist_search", "Packagist PHP Package Search", "code", "keyless", "", "Free, no key", "Each package keeps its own license.", "https://packagist.org/apidoc", ["workforce", "coding", "tools"]),
    ("maven_search", "Maven Central Java Package Search", "code", "keyless", "", "Free, no key", "Each artifact keeps its own license.", "https://central.sonatype.org/search/rest-api-guide/", ["workforce", "coding", "tools"]),
    ("nuget_search", "NuGet .NET Package Search", "code", "keyless", "", "Free, no key", "Each package keeps its own license.", "https://learn.microsoft.com/en-us/nuget/api/search-query-service-resource", ["workforce", "coding", "tools"]),
    ("dockerhub_search", "Docker Hub Image Search", "code", "keyless", "", "Free public search, no key", "Each image keeps its own license; verify before pulling.", "https://docs.docker.com/docker-hub/api/latest/", ["workforce", "coding", "tools"]),
    ("gitlab_projects", "GitLab Public Project Search", "code", "keyless", "", "Free public API, no key, rate-limited", "Each project keeps its own license.", "https://docs.gitlab.com/ee/api/projects.html", ["workforce", "coding", "research", "tools"]),
    ("github_repos", "GitHub Public Repository Search", "code", "keyless", "", "Free unauthenticated, search about 10 req/min per IP", "Each repo keeps its own license. Not GitHub Models (retired).", "https://docs.github.com/en/rest/search/search", ["workforce", "coding", "research", "tools"]),
    ("orcid_search", "ORCID Researcher Search", "research", "keyless", "", "Free public API, no key", "Public profile data only; respect ORCID terms.", "https://info.orcid.org/documentation/features/public-api/", ["brain", "research", "tools"]),
    ("ror_orgs", "ROR Research Organization Search", "research", "keyless", "", "Free, no key, CC0 data", "Credit ROR.", "https://ror.readme.io/docs/rest-api", ["brain", "research", "tools"]),
    ("datacite_search", "DataCite DOI Search", "research", "keyless", "", "Free, no key", "Metadata CC0; datasets keep own terms.", "https://support.datacite.org/docs/api", ["brain", "research", "tools"]),
    ("doaj_search", "DOAJ Open-Access Journal Search", "research", "keyless", "", "Free, no key", "Articles keep CC licenses; keep attribution.", "https://doaj.org/api/docs", ["brain", "research", "tools"]),
    ("inaturalist_taxa", "iNaturalist Species Search", "data", "keyless", "", "Free, no key, fair use about 60 req/min", "Taxon data CC-licensed; credit iNaturalist.", "https://api.inaturalist.org/v1/docs/", ["gody", "tools", "research", "studios"]),
    ("wikimedia_commons", "Wikimedia Commons Media Search", "media", "keyless", "", "Free, no key", "Per-file license; keep attribution/share-alike where required.", "https://commons.wikimedia.org/wiki/Commons:API", ["studios", "promo", "tools"]),
    ("conceptnet_lookup", "ConceptNet Commonsense Lookup", "knowledge", "keyless", "", "Free, no key", "Data CC BY-SA: attribution + share-alike.", "https://conceptnet.io/", ["gody", "brain", "tools"]),
    ("dbpedia_lookup", "DBpedia Entity Lookup", "knowledge", "keyless", "", "Free, no key", "Data CC BY-SA: attribution + share-alike.", "https://lookup.dbpedia.org/", ["brain", "research", "tools"]),
    ("open_trivia", "Open Trivia Database Questions", "media", "keyless", "", "Free, no key", "Questions CC BY-SA 4.0: attribution + share-alike.", "https://opentdb.com/api_config.php", ["studios", "tools", "gody"]),
    ("mathjs_eval", "math.js Expression Evaluator", "utilities", "keyless", "", "Free public API, no key", "Arithmetic only; allowlisted characters, capped.", "https://api.mathjs.org/", ["tools", "gody", "workforce"]),
    ("dicebear_avatar", "DiceBear Avatar Generator (URL)", "design", "keyless", "", "Free API, no key", "Each avatar style keeps its own license; check before shipping.", "https://www.dicebear.com/how-to-use/http-api/", ["avatar", "studios", "tools"]),
    ("picsum_photos", "Lorem Picsum Placeholder Photos", "media", "keyless", "", "Free, no key", "Placeholder photos; check photo rights before commercial hero use.", "https://picsum.photos/", ["studios", "tools", "promo"]),
    ("chesscom_player", "Chess.com Public Player Lookup", "media", "keyless", "", "Free public API, no key, serial requests only", "Public profile data; respect fair-use.", "https://www.chess.com/news/view/published-data-api", ["tools", "gody"]),
    ("lichess_player", "Lichess Public Player Lookup", "media", "keyless", "", "Free, no key, rate-limited", "Public profile data; respect fair-use.", "https://lichess.org/api", ["tools", "gody"]),
]

TOOL_IDS = [t[0] for t in TOOLS]
_BY_ID = {t[0]: t for t in TOOLS}
_UA = {"User-Agent": "MagicOfAI/1.0 (free-tools; contact owner)"}


#: Subscription tier-gating (Dec 21, 2026): AI tools split by tier —
#: more money, more tools. Starter basics, Creator research/media,
#: Pro code/vision/documents, Studio model/crypto/moderation.
#: Key-pending tools are at least Pro; catalog-only/rejected are never
#: routed at any tier. Trial = Universe (all features), owner = all.
CATEGORY_MIN_TIER = {
    "language": "starter", "knowledge": "starter", "utilities": "starter",
    "calendar": "starter", "maps": "starter", "data": "starter",
    "research": "creator", "media": "creator", "design": "creator",
    "music": "creator", "voice": "creator",
    "code": "pro", "documents": "pro", "vision": "pro", "health": "pro",
    "model": "studio", "crypto": "studio", "moderation": "studio",
}
_TIER_RANK = {"locked": 0, "free": 0, "starter": 1, "creator": 2,
              "pro": 3, "studio": 4, "universe": 5, "trial": 5, "owner": 6}


def min_tier_for(entry) -> str:
    _id, _name, cat, access = entry[0], entry[1], entry[2], entry[3]
    if access in ("catalog_only", "rejected"):
        return "universe"  # label only — never routed at any tier
    tier = CATEGORY_MIN_TIER.get(cat, "creator")
    if access == "key_pending" and _TIER_RANK[tier] < _TIER_RANK["pro"]:
        tier = "pro"
    return tier


def tool_min_tier(tool_id: str) -> str | None:
    entry = _BY_ID.get(tool_id)
    return min_tier_for(entry) if entry else None


def catalog(user_tier: str | None = None) -> list[dict]:
    out = []
    for entry in TOOLS:
        if entry[3] == "rejected":
            continue  # Dec 23, 2026: not-free/rejected off user surfaces; invoke() still refuses
        tid, name, cat, access, env, limits, caution, docs, wired = entry
        configured = access == "keyless" or bool(env and env_or_setting(env))
        min_tier = min_tier_for(entry)
        unlocked = (user_tier is None or
                    _TIER_RANK.get(user_tier, 0) >= _TIER_RANK[min_tier])
        out.append({"id": tid, "name": name, "category": cat,
                    "access": access, "env_var": env or None,
                    "free_limits": limits, "caution": caution,
                    "docs_url": docs,
                    "connected_to": (wired if access in
                                     ("catalog_only", "rejected")
                                     else surfaces_for(cat, wired)),
                    "configured": configured,
                    "min_tier": min_tier, "unlocked": unlocked,
                    "routed": access in ("keyless", "key_pending")})
    return out


def _get(url: str, params: dict | None = None) -> httpx.Response:
    r = httpx.get(url, params=params, headers=_UA, timeout=20,
                  follow_redirects=True)
    if r.status_code != 200:
        raise RuntimeError(f"HTTP {r.status_code}: {r.text[:160]}")
    return r


def _q(p: dict, *names: str) -> str:
    for n in names:
        v = str(p.get(n) or "").strip()
        if v:
            return v[:500]
    raise ValueError(f"missing parameter: {'/'.join(names)}")


def invoke(tool_id: str, params: dict | None = None) -> dict:
    """Run one free tool. Honest errors; never fakes a result."""
    p = params or {}
    entry = _BY_ID.get(tool_id)
    if entry is None:
        raise ValueError(f"unknown free tool: {tool_id}")
    _id, _name, _cat, access, env, *_rest = entry
    if access in ("catalog_only", "rejected"):
        raise ValueError(f"{tool_id} is catalog-only and never routed "
                         f"({entry[6]})")
    if access == "key_pending" and not env_or_setting(env):
        return {"tool": tool_id, "configured": False, "stub": True,
                "detail": f"Free key pending: James sign up free, set "
                          f"{env} in Vercel env (never chat)."}
    fn = _IMPL.get(tool_id)
    if fn is None:  # key-pending adapters below cover all routed ids
        raise ValueError(f"{tool_id} has no adapter")
    result = fn(p)
    return {"tool": tool_id, "configured": True, "stub": False,
            "result": result}


# ------------------------------------------------------------- adapters
def _mymemory(p):
    text = _q(p, "text", "q")[:480]
    src = str(p.get("source") or "en")[:8]
    dst = str(p.get("target") or "es")[:8]
    data = _get("https://api.mymemory.translated.net/get",
                {"q": text, "langpair": f"{src}|{dst}"}).json()
    if str(data.get("responseStatus")) != "200" or data.get("quotaFinished"):
        raise RuntimeError(f"MyMemory: {data.get('responseDetails') or 'quota/error'}")
    return {"translated": data["responseData"]["translatedText"],
            "source": src, "target": dst,
            "note": "MyMemory fallback translator (commercial terms "
                    "not stated)."}


def _languagetool(p):
    text = _q(p, "text")[:8000]
    r = httpx.post("https://api.languagetool.org/v2/check",
                   data={"text": text,
                         "language": str(p.get("language") or "en-US")},
                   headers=_UA, timeout=25)
    if r.status_code != 200:
        raise RuntimeError(f"LanguageTool HTTP {r.status_code}")
    matches = [{"message": m.get("message"), "offset": m.get("offset"),
                "length": m.get("length"),
                "replacements": [x.get("value") for x in
                                 (m.get("replacements") or [])[:3]],
                "rule": (m.get("rule") or {}).get("id")}
               for m in r.json().get("matches", [])[:30]]
    return {"matches": matches, "count": len(matches)}


def wikipedia_search(query: str, max_results: int = 5) -> list[dict]:
    """Research-chain shape: [{title,url,summary,source}]."""
    data = _get("https://en.wikipedia.org/w/api.php",
                {"action": "query", "list": "search", "srsearch": query,
                 "srlimit": max_results, "format": "json"}).json()
    out = []
    for row in data.get("query", {}).get("search", []):
        title = row.get("title", "")
        out.append({"title": title,
                    "url": "https://en.wikipedia.org/wiki/"
                           + title.replace(" ", "_"),
                    "summary": re.sub(r"<[^>]+>", "",
                                      row.get("snippet", ""))[:600],
                    "source": "wikipedia"})
    return out


def duckduckgo_search(query: str, max_results: int = 5) -> list[dict]:
    resp = _get("https://api.duckduckgo.com/",
                {"q": query, "format": "json", "no_html": 1})
    try:
        data = resp.json()
    except ValueError:
        return []  # DDG sometimes answers non-JSON; honest empty
    out = []
    if data.get("AbstractText"):
        out.append({"title": data.get("Heading") or query,
                    "url": data.get("AbstractURL", ""),
                    "summary": data["AbstractText"][:600],
                    "source": "duckduckgo"})
    for topic in data.get("RelatedTopics", [])[:max_results]:
        if isinstance(topic, dict) and topic.get("Text"):
            out.append({"title": topic["Text"][:90],
                        "url": topic.get("FirstURL", ""),
                        "summary": topic["Text"][:600],
                        "source": "duckduckgo"})
    return out[:max_results]


def _wikipedia(p):
    q = _q(p, "query", "q", "title")
    rows = wikipedia_search(q, 5)
    summary = None
    if rows:
        try:
            title = rows[0]["title"].replace(" ", "_")
            s = _get(f"https://en.wikipedia.org/api/rest_v1/page/summary/{title}").json()
            summary = {"title": s.get("title"), "extract": s.get("extract"),
                       "url": (s.get("content_urls") or {}).get(
                           "desktop", {}).get("page")}
        except Exception:
            summary = None
    return {"summary": summary, "results": rows,
            "attribution": "Wikipedia, CC BY-SA"}


def _wikidata(p):
    q = _q(p, "query", "q")
    data = _get("https://www.wikidata.org/w/api.php",
                {"action": "wbsearchentities", "search": q,
                 "language": "en", "format": "json", "limit": 8}).json()
    return {"entities": [{"id": e.get("id"), "label": e.get("label"),
                          "description": e.get("description")}
                         for e in data.get("search", [])]}


def _dictionary(p):
    word = re.sub(r"[^A-Za-z'-]", "", _q(p, "word", "query"))[:60]
    if not word:
        raise ValueError("word required")
    data = _get(f"https://api.dictionaryapi.dev/api/v2/entries/en/{word}").json()
    entry = data[0] if isinstance(data, list) and data else {}
    return {"word": entry.get("word", word),
            "phonetic": entry.get("phonetic"),
            "meanings": [{"part_of_speech": m.get("partOfSpeech"),
                          "definitions": [d.get("definition") for d in
                                          m.get("definitions", [])[:3]]}
                         for m in entry.get("meanings", [])[:5]]}


def _openlibrary(p):
    q = _q(p, "query", "q")
    data = _get("https://openlibrary.org/search.json",
                {"q": q, "limit": 8}).json()
    return {"books": [{"title": d.get("title"),
                       "authors": d.get("author_name", [])[:3],
                       "first_publish_year": d.get("first_publish_year"),
                       "key": d.get("key")}
                      for d in data.get("docs", [])]}


def _crossref(p):
    q = _q(p, "query", "q")
    data = _get("https://api.crossref.org/works",
                {"query": q, "rows": 8}).json()
    return {"works": [{"title": (i.get("title") or [""])[0],
                       "doi": i.get("DOI"), "type": i.get("type"),
                       "publisher": i.get("publisher")}
                      for i in data.get("message", {}).get("items", [])]}


def _semantic_scholar(p):
    q = _q(p, "query", "q")
    headers = dict(_UA)
    key = env_or_setting("SEMANTIC_SCHOLAR_API_KEY")
    if key:
        headers["x-api-key"] = key
    r = httpx.get("https://api.semanticscholar.org/graph/v1/paper/search",
                  params={"query": q, "limit": 8,
                          "fields": "title,year,abstract,url"},
                  headers=headers, timeout=20)
    if r.status_code != 200:
        raise RuntimeError(f"Semantic Scholar HTTP {r.status_code} "
                           "(shared keyless rate limit; free key raises it)")
    return {"papers": [{"title": d.get("title"), "year": d.get("year"),
                        "url": d.get("url"),
                        "abstract": (d.get("abstract") or "")[:400]}
                       for d in r.json().get("data", [])]}


def _arxiv(p):
    q = _q(p, "query", "q")
    xml = _get("https://export.arxiv.org/api/query",
               {"search_query": f"all:{q}", "max_results": 8}).text
    ns = {"a": "http://www.w3.org/2005/Atom"}
    root = ET.fromstring(xml)
    papers = []
    for e in root.findall("a:entry", ns):
        papers.append({
            "title": " ".join((e.findtext("a:title", "", ns)).split()),
            "summary": " ".join((e.findtext("a:summary", "", ns)).split())[:400],
            "url": e.findtext("a:id", "", ns)})
    return {"papers": papers}


def _frankfurter(p):
    base = re.sub(r"[^A-Z]", "", str(p.get("base") or "USD").upper())[:3]
    symbols = re.sub(r"[^A-Z,]", "",
                     str(p.get("symbols") or "EUR,GBP,JPY").upper())[:40]
    data = _get("https://api.frankfurter.app/latest",
                {"from": base, "to": symbols}).json()
    return {"base": data.get("base"), "date": data.get("date"),
            "rates": data.get("rates"),
            "note": "ECB reference rates, not trading prices."}


def _imagga(p):
    url = _q(p, "image_url", "url")
    if not url.startswith("https://"):
        raise ValueError("image_url must be https")
    secret = env_or_setting("IMAGGA_API_SECRET")
    r = httpx.get("https://api.imagga.com/v2/tags",
                  params={"image_url": url},
                  auth=(env_or_setting("IMAGGA_API_KEY"), secret),
                  headers=_UA, timeout=25)
    if r.status_code != 200:
        raise RuntimeError(f"Imagga HTTP {r.status_code}")
    tags = r.json().get("result", {}).get("tags", [])
    return {"tags": [{"tag": t.get("tag", {}).get("en"),
                      "confidence": t.get("confidence")}
                     for t in tags[:15]],
            "attribution": "Powered by Imagga"}


def _removebg(p):
    url = _q(p, "image_url", "url")
    if not url.startswith("https://"):
        raise ValueError("image_url must be https")
    r = httpx.post("https://api.remove.bg/v1.0/removebg",
                   data={"image_url": url, "size": "preview"},
                   headers={**_UA, "X-Api-Key":
                            env_or_setting("REMOVEBG_API_KEY")}, timeout=40)
    if r.status_code != 200:
        raise RuntimeError(f"remove.bg HTTP {r.status_code}: {r.text[:160]}")
    import base64
    return {"image_png_base64": base64.b64encode(r.content).decode(),
            "note": "Free preview size (low-res), labelled."}


def _photoroom(p):
    url = _q(p, "image_url", "url")
    if not url.startswith("https://"):
        raise ValueError("image_url must be https")
    r = httpx.post("https://sdk.photoroom.com/v1/segment",
                   data={"image_url": url},
                   headers={**_UA, "x-api-key":
                            env_or_setting("PHOTOROOM_API_KEY")}, timeout=40)
    if r.status_code != 200:
        raise RuntimeError(f"Photoroom HTTP {r.status_code}")
    import base64
    return {"image_png_base64": base64.b64encode(r.content).decode(),
            "note": "Sandbox result may be watermarked."}


def _voicerss(p):
    text = _q(p, "text")[:500]
    r = httpx.get("https://api.voicerss.org/",
                  params={"key": env_or_setting("VOICERSS_API_KEY"),
                          "hl": str(p.get("language") or "en-us"),
                          "src": text, "c": "MP3"}, headers=_UA, timeout=30)
    if r.status_code != 200 or r.content[:5] == b"ERROR":
        raise RuntimeError(f"VoiceRSS: {r.text[:160]}")
    import base64
    return {"audio_mp3_base64": base64.b64encode(r.content).decode()}


def _brave(p):
    q = _q(p, "query", "q")
    r = httpx.get("https://api.search.brave.com/res/v1/web/search",
                  params={"q": q, "count": 8},
                  headers={**_UA, "X-Subscription-Token":
                           env_or_setting("BRAVE_SEARCH_API_KEY")}, timeout=20)
    if r.status_code != 200:
        raise RuntimeError(f"Brave HTTP {r.status_code}")
    return {"results": [{"title": x.get("title"), "url": x.get("url"),
                         "summary": (x.get("description") or "")[:400]}
                        for x in r.json().get("web", {}).get("results", [])]}


def _llamaparse(p):
    raise RuntimeError("LlamaParse key present but upload flow not wired "
                       "yet — use OCR.space / RAG upload (honest stub).")


# ------------------------------------------------- Cycle 5 adapters
def _f(p, name, lo, hi, default=None):
    try:
        v = float(p.get(name, default))
    except (TypeError, ValueError):
        raise ValueError(f"{name} must be a number")
    if not lo <= v <= hi:
        raise ValueError(f"{name} out of range {lo}..{hi}")
    return v


def _nominatim(p):
    q = _q(p, "query", "q", "place")
    data = _get("https://nominatim.openstreetmap.org/search",
                {"q": q, "format": "jsonv2", "limit": 5}).json()
    return {"places": [{"name": d.get("display_name"), "lat": d.get("lat"),
                        "lon": d.get("lon"), "type": d.get("type")}
                       for d in data if isinstance(d, dict)],
            "attribution": "© OpenStreetMap contributors, ODbL"}


def _nager(p):
    year = int(_f(p, "year", 2000, 2100, 2026))
    country = re.sub(r"[^A-Z]", "", str(p.get("country") or "US").upper())
    if len(country) != 2:
        raise ValueError("country must be a 2-letter code")
    data = _get(f"https://date.nager.at/api/v3/PublicHolidays/{year}/{country}").json()
    return {"year": year, "country": country,
            "holidays": [{"date": h.get("date"), "name": h.get("name"),
                          "local_name": h.get("localName")}
                         for h in data[:40] if isinstance(h, dict)]}


def _open_food_facts(p):
    barcode = re.sub(r"\D", "", str(p.get("barcode") or ""))[:20]
    if barcode:
        data = _get(f"https://world.openfoodfacts.org/api/v2/product/{barcode}.json").json()
        prod = data.get("product") or {}
        if not prod:
            raise RuntimeError("Open Food Facts: product not found")
        return {"product": _off_row(prod),
                "attribution": "Open Food Facts, ODbL"}
    q = _q(p, "query", "q")
    data = _get("https://world.openfoodfacts.org/cgi/search.pl",
                {"search_terms": q, "search_simple": 1, "action": "process",
                 "json": 1, "page_size": 8}).json()
    return {"products": [_off_row(x) for x in data.get("products", [])[:8]],
            "attribution": "Open Food Facts, ODbL"}


def _off_row(x):
    n = x.get("nutriments") or {}
    return {"name": x.get("product_name"), "brands": x.get("brands"),
            "code": x.get("code"),
            "nutriscore": x.get("nutriscore_grade"),
            "energy_kcal_100g": n.get("energy-kcal_100g"),
            "proteins_100g": n.get("proteins_100g"),
            "sugars_100g": n.get("sugars_100g")}


def _pubmed(p):
    q = _q(p, "query", "q")
    ids = _get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi",
               {"db": "pubmed", "term": q, "retmode": "json",
                "retmax": 8}).json().get("esearchresult", {}).get("idlist", [])
    if not ids:
        return {"papers": []}
    summ = _get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi",
                {"db": "pubmed", "id": ",".join(ids),
                 "retmode": "json"}).json().get("result", {})
    return {"papers": [{"pmid": i, "title": (summ.get(i) or {}).get("title"),
                        "journal": (summ.get(i) or {}).get("fulljournalname"),
                        "pubdate": (summ.get(i) or {}).get("pubdate"),
                        "url": f"https://pubmed.ncbi.nlm.nih.gov/{i}/"}
                       for i in ids]}


def openalex_search(query: str, max_results: int = 5) -> list[dict]:
    params = {"search": query, "per-page": max_results,
              "select": "id,title,publication_year,doi,primary_location"}
    key = env_or_setting("OPENALEX_API_KEY")
    if key:
        params["api_key"] = key
    data = _get("https://api.openalex.org/works", params).json()
    out = []
    for w in data.get("results", []):
        loc = (w.get("primary_location") or {}).get("landing_page_url")
        out.append({"title": w.get("title") or "",
                    "url": loc or w.get("doi") or w.get("id") or "",
                    "summary": f"OpenAlex work, {w.get('publication_year')}",
                    "source": "openalex"})
    return out


def hackernews_search(query: str, max_results: int = 5) -> list[dict]:
    data = _get("https://hn.algolia.com/api/v1/search",
                {"query": query, "hitsPerPage": max_results}).json()
    return [{"title": h.get("title") or h.get("story_title") or "",
             "url": h.get("url") or
             f"https://news.ycombinator.com/item?id={h.get('objectID')}",
             "summary": f"Hacker News, {h.get('points')} points, "
                        f"{h.get('num_comments')} comments",
             "source": "hackernews"}
            for h in data.get("hits", []) if h.get("title") or h.get("story_title")]


def _stackexchange(p):
    q = _q(p, "query", "q")
    site = re.sub(r"[^a-z.]", "", str(p.get("site") or "stackoverflow"))[:40]
    data = _get("https://api.stackexchange.com/2.3/search/advanced",
                {"order": "desc", "sort": "relevance", "q": q,
                 "site": site, "pagesize": 8}).json()
    return {"questions": [{"title": i.get("title"), "link": i.get("link"),
                           "score": i.get("score"),
                           "answered": i.get("is_answered"),
                           "tags": i.get("tags", [])[:5]}
                          for i in data.get("items", [])],
            "attribution": "Stack Exchange, CC BY-SA"}


def _npm(p):
    q = _q(p, "query", "q", "package")
    data = _get("https://registry.npmjs.org/-/v1/search",
                {"text": q, "size": 8}).json()
    return {"packages": [{"name": (o.get("package") or {}).get("name"),
                          "version": (o.get("package") or {}).get("version"),
                          "description": ((o.get("package") or {})
                                          .get("description") or "")[:200],
                          "license": (o.get("package") or {}).get("license")}
                         for o in data.get("objects", [])]}


def _pypi(p):
    name = re.sub(r"[^A-Za-z0-9_.-]", "", _q(p, "package", "query"))[:80]
    if not name:
        raise ValueError("package required")
    info = _get(f"https://pypi.org/pypi/{name}/json").json().get("info", {})
    return {"name": info.get("name"), "version": info.get("version"),
            "summary": info.get("summary"), "license": info.get("license"),
            "home_page": info.get("home_page") or info.get("project_url")}


def _qr(p):
    import base64
    from urllib.parse import quote
    data_text = _q(p, "data", "text", "url")[:900]
    size = int(_f(p, "size", 80, 600, 240))
    r = _get("https://api.qrserver.com/v1/create-qr-code/",
             {"size": f"{size}x{size}", "data": data_text})
    if len(r.content) > 300_000 or not r.content.startswith(b"\x89PNG"):
        raise RuntimeError("QR service returned an unexpected payload")
    return {"image_png_base64": base64.b64encode(r.content).decode(),
            "image_url": "https://api.qrserver.com/v1/create-qr-code/"
                         f"?size={size}x{size}&data={quote(data_text, safe='')}",
            "note": "Static QR code (goQR.me free API, commercial OK)."}


def _color(p):
    hexv = re.sub(r"[^0-9A-Fa-f]", "", str(p.get("hex") or "7C3AED"))[:6]
    if len(hexv) != 6:
        raise ValueError("hex must be 6 hex digits")
    mode = str(p.get("mode") or "analogic")
    if mode not in ("monochrome", "monochrome-dark", "monochrome-light",
                    "analogic", "complement", "analogic-complement",
                    "triad", "quad"):
        raise ValueError("unknown color mode")
    data = _get("https://www.thecolorapi.com/scheme",
                {"hex": hexv, "mode": mode, "count": 5}).json()
    return {"seed": f"#{hexv.upper()}", "mode": mode,
            "colors": [{"hex": (c.get("hex") or {}).get("value"),
                        "name": (c.get("name") or {}).get("value")}
                       for c in data.get("colors", [])]}


def _iconify(p):
    q = _q(p, "query", "q")
    data = _get("https://api.iconify.design/search",
                {"query": q, "limit": 16}).json()
    return {"icons": data.get("icons", [])[:16],
            "note": "Each icon set keeps its own license — check before "
                    "shipping. SVG: https://api.iconify.design/{prefix}/"
                    "{name}.svg"}


def _sunrise(p):
    lat = _f(p, "lat", -90, 90)
    lng = _f(p, "lng", -180, 180)
    data = _get("https://api.sunrise-sunset.org/json",
                {"lat": lat, "lng": lng, "formatted": 0}).json()
    if data.get("status") != "OK":
        raise RuntimeError(f"sunrise-sunset: {data.get('status')}")
    r = data.get("results", {})
    return {"sunrise_utc": r.get("sunrise"), "sunset_utc": r.get("sunset"),
            "solar_noon_utc": r.get("solar_noon"),
            "day_length_seconds": r.get("day_length"),
            "attribution": "sunrise-sunset.org"}


def _usgs(p):
    minmag = _f(p, "min_magnitude", 0, 10, 4.5)
    data = _get("https://earthquake.usgs.gov/fdsnws/event/1/query",
                {"format": "geojson", "limit": 10, "orderby": "time",
                 "minmagnitude": minmag}).json()
    return {"earthquakes": [
        {"place": (f.get("properties") or {}).get("place"),
         "magnitude": (f.get("properties") or {}).get("mag"),
         "time_ms": (f.get("properties") or {}).get("time"),
         "url": (f.get("properties") or {}).get("url")}
        for f in data.get("features", [])]}


def _openfda(p):
    q = _q(p, "query", "q", "drug")
    r = httpx.get("https://api.fda.gov/drug/label.json",
                  params={"search": f'openfda.brand_name:"{q}"', "limit": 3},
                  headers=_UA, timeout=20)
    if r.status_code == 404:
        return {"drugs": [], "note": "No openFDA label matched."}
    if r.status_code != 200:
        raise RuntimeError(f"openFDA HTTP {r.status_code}")
    return {"drugs": [{"brand": ((d.get("openfda") or {})
                                 .get("brand_name") or [None])[0],
                       "generic": ((d.get("openfda") or {})
                                   .get("generic_name") or [None])[0],
                       "purpose": (d.get("purpose") or [""])[0][:300]}
                      for d in r.json().get("results", [])],
            "note": "Reference only — not medical advice."}


def _musicbrainz(p):
    q = _q(p, "query", "q")
    kind = str(p.get("kind") or "artist")
    if kind not in ("artist", "recording", "release"):
        raise ValueError("kind must be artist/recording/release")
    data = _get(f"https://musicbrainz.org/ws/2/{kind}/",
                {"query": q, "fmt": "json", "limit": 8}).json()
    rows = data.get(kind + "s", [])
    return {"results": [{"name": r.get("name") or r.get("title"),
                         "id": r.get("id"), "score": r.get("score"),
                         "type": r.get("type"),
                         "country": r.get("country")}
                        for r in rows],
            "attribution": "MusicBrainz"}


def _tvmaze(p):
    q = _q(p, "query", "q")
    data = _get("https://api.tvmaze.com/search/shows", {"q": q}).json()
    return {"shows": [{"name": (d.get("show") or {}).get("name"),
                       "genres": (d.get("show") or {}).get("genres"),
                       "premiered": (d.get("show") or {}).get("premiered"),
                       "rating": ((d.get("show") or {}).get("rating")
                                  or {}).get("average"),
                       "url": (d.get("show") or {}).get("url")}
                      for d in data[:8] if isinstance(d, dict)],
            "attribution": "TVmaze, CC BY-SA"}


def _openverse(p):
    q = _q(p, "query", "q")
    kind = str(p.get("kind") or "images")
    if kind not in ("images", "audio"):
        raise ValueError("kind must be images/audio")
    data = _get(f"https://api.openverse.org/v1/{kind}/",
                {"q": q, "license_type": "commercial",
                 "page_size": 8}).json()
    return {"results": [{"title": r.get("title"), "url": r.get("url"),
                         "license": r.get("license"),
                         "license_url": r.get("license_url"),
                         "attribution": r.get("attribution"),
                         "creator": r.get("creator")}
                        for r in data.get("results", [])],
            "note": "Commercial-license filter on; keep attribution. "
                    "Made with Openverse."}


def _purgomalum(p):
    text = _q(p, "text")[:1000]
    data = _get("https://www.purgomalum.com/service/json",
                {"text": text}).json()
    cleaned = data.get("result", "")
    return {"cleaned": cleaned, "changed": cleaned != text,
            "note": "Word-list first pass, not full moderation."}


_POS = set("good great love amazing awesome happy best beautiful win "
           "success excellent fantastic wonderful glad enjoy brilliant "
           "perfect fun cool nice strong hope proud".split())
_NEG = set("bad hate terrible awful worst sad angry fail failure broken "
           "ugly boring stupid wrong problem fear pain lose lost horrible "
           "poor weak".split())
_STOP = set("the a an and or but if then else for to of in on at by with "
            "is are was were be been it its this that these those i you "
            "he she we they as from not no do does have has had will "
            "would can could should".split())


def _local_nlp(p):
    text = _q(p, "text")[:20000]
    words = re.findall(r"[A-Za-z']+", text.lower())
    sentences = [s.strip() for s in re.split(r"[.!?]+", text) if s.strip()]
    pos = sum(w in _POS for w in words)
    neg = sum(w in _NEG for w in words)
    score = (pos - neg) / max(1, pos + neg)
    freq: dict[str, int] = {}
    for w in words:
        if w not in _STOP and len(w) > 2:
            freq[w] = freq.get(w, 0) + 1
    keywords = [w for w, _ in sorted(freq.items(),
                                     key=lambda kv: -kv[1])[:10]]
    syll = sum(max(1, len(re.findall(r"[aeiouy]+", w))) for w in words)
    flesch = (206.835 - 1.015 * (len(words) / max(1, len(sentences)))
              - 84.6 * (syll / max(1, len(words)))) if words else 0
    ranked = sorted(sentences,
                    key=lambda s: -sum(freq.get(w, 0) for w in
                                       re.findall(r"[a-z']+", s.lower())))
    return {"sentiment_score": round(score, 3),
            "sentiment_label": ("positive" if score > 0.15 else
                                "negative" if score < -0.15 else "neutral"),
            "positive_hits": pos, "negative_hits": neg,
            "word_count": len(words), "sentence_count": len(sentences),
            "reading_ease_flesch": round(flesch, 1),
            "keywords": keywords,
            "extractive_summary": ". ".join(ranked[:3])[:800],
            "note": "Local lexicon/heuristic estimates — not a model."}


def _stooq(p):
    symbol = re.sub(r"[^A-Za-z0-9.^_-]", "",
                    str(p.get("symbol") or "aapl.us"))[:20].lower()
    text = _get("https://stooq.com/q/l/",
                {"s": symbol, "f": "sd2t2ohlcv", "h": "", "e": "csv"}).text
    lines = [ln for ln in text.strip().splitlines() if ln]
    if len(lines) < 2 or "N/D" in lines[1]:
        raise RuntimeError(f"Stooq: no quote for {symbol}")
    cols = lines[0].split(",")
    vals = lines[1].split(",")
    return {"symbol": symbol, "quote": dict(zip(cols, vals)),
            "note": "Delayed/reference quote, not trading."}


def _mempool(p):
    fees = _get("https://mempool.space/api/v1/fees/recommended").json()
    prices = _get("https://mempool.space/api/v1/prices").json()
    return {"fees_sat_vb": fees,
            "btc_price": {k: prices.get(k) for k in ("USD", "EUR", "GBP")},
            "note": "Reference data, not trading advice."}


def _archive(p):
    q = _q(p, "query", "q")
    data = _get("https://archive.org/advancedsearch.php",
                {"q": q, "fl[]": ["identifier", "title", "mediatype"],
                 "rows": 8, "output": "json"}).json()
    docs = (data.get("response") or {}).get("docs", [])
    return {"items": [{"identifier": d.get("identifier"),
                       "title": d.get("title"),
                       "mediatype": d.get("mediatype"),
                       "url": f"https://archive.org/details/"
                              f"{d.get('identifier')}"} for d in docs],
            "note": "Per-item rights vary — check before reuse."}


def _gbif(p):
    q = _q(p, "query", "q")
    data = _get("https://api.gbif.org/v1/species/search",
                {"q": q, "limit": 8}).json()
    return {"species": [{"scientific_name": r.get("scientificName"),
                         "rank": r.get("rank"), "kingdom": r.get("kingdom"),
                         "status": r.get("taxonomicStatus")}
                        for r in data.get("results", [])],
            "attribution": "GBIF"}


def _nasa(p):
    r = httpx.get("https://science.nasa.gov/wp-json/wp/v2/apod-basic/",
                  params={"api_key": env_or_setting("NASA_API_KEY")},
                  headers=_UA, timeout=25)
    if r.status_code != 200:
        raise RuntimeError(f"NASA APOD HTTP {r.status_code} "
                           "(new endpoint; verify with James's key)")
    data = r.json()
    rows = data if isinstance(data, list) else [data]
    return {"entries": [{"title": (x.get("title") or {}).get("rendered")
                         if isinstance(x.get("title"), dict)
                         else x.get("title"),
                         "date": x.get("date"),
                         "link": x.get("link")} for x in rows[:3]],
            "note": "NASA content generally public domain; credit NASA."}


def _openaq(p):
    r = httpx.get("https://api.openaq.org/v3/locations",
                  params={"limit": 8},
                  headers={**_UA, "X-API-Key":
                           env_or_setting("OPENAQ_API_KEY")}, timeout=20)
    if r.status_code != 200:
        raise RuntimeError(f"OpenAQ HTTP {r.status_code}")
    return {"locations": [{"id": x.get("id"), "name": x.get("name"),
                           "locality": x.get("locality"),
                           "country": (x.get("country") or {}).get("code")}
                          for x in r.json().get("results", [])],
            "attribution": "OpenAQ, CC BY"}


def _usda(p):
    q = _q(p, "query", "q")
    r = httpx.get("https://api.nal.usda.gov/fdc/v1/foods/search",
                  params={"query": q, "pageSize": 8,
                          "api_key": env_or_setting("USDA_FOODDATA_API_KEY")},
                  headers=_UA, timeout=20)
    if r.status_code != 200:
        raise RuntimeError(f"USDA FoodData HTTP {r.status_code}")
    return {"foods": [{"description": f.get("description"),
                       "brand": f.get("brandOwner"),
                       "data_type": f.get("dataType")}
                      for f in r.json().get("foods", [])],
            "note": "USDA public-domain reference data."}


# --- Dec 20 late adapters: fixed endpoints only, capped results ---
def _rows(rows, keys, limit=8):
    return [{k: r.get(k) for k in keys} for r in (rows or [])[:limit]
            if isinstance(r, dict)]


def _datamuse(p):
    word = _q(p, "word", "query", "q")
    mode = str(p.get("mode") or "rhyme").lower()
    param = {"rhyme": "rel_rhy", "synonym": "rel_syn",
             "antonym": "rel_ant", "related": "ml",
             "sounds": "sl", "spelled": "sp"}.get(mode, "rel_rhy")
    data = _get("https://api.datamuse.com/words",
                {param: word, "max": 12}).json()
    return {"word": word, "mode": mode,
            "words": _rows(data, ("word", "score"), 12),
            "attribution": "Word data from the Datamuse API "
                           "(https://www.datamuse.com/api/)"}


def _gutendex(p):
    q = _q(p, "query", "q")
    data = _get("https://gutendex.com/books/",
                {"search": q, "copyright": "false"}).json()
    return {"books": [{"id": b.get("id"), "title": b.get("title"),
                       "authors": [a.get("name") for a in
                                   b.get("authors", [])],
                       "languages": b.get("languages"),
                       "download_count": b.get("download_count"),
                       "formats": {k: v for k, v in
                                   (b.get("formats") or {}).items()
                                   if "text/plain" in k or "epub" in k}}
                      for b in data.get("results", [])[:8]],
            "note": "Project Gutenberg public-domain catalogue via Gutendex."}


def _poetrydb(p):
    q = _q(p, "query", "q", "title")
    field = "author" if str(p.get("by") or "") == "author" else "title"
    data = _get(f"https://poetrydb.org/{field}/"
                f"{httpx.URL(q).path}").json()
    if isinstance(data, dict):
        return {"poems": [], "note": data.get("reason", "not found")}
    return {"poems": [{"title": x.get("title"), "author": x.get("author"),
                       "lines": (x.get("lines") or [])[:12],
                       "linecount": x.get("linecount")}
                      for x in data[:5]]}


def _europe_pmc(p):
    q = _q(p, "query", "q")
    data = _get("https://www.ebi.ac.uk/europepmc/webservices/rest/search",
                {"query": q, "format": "json", "pageSize": 8,
                 "resultType": "lite"}).json()
    rows = ((data.get("resultList") or {}).get("result") or [])
    return {"papers": _rows(rows, ("id", "title", "authorString",
                                   "journalTitle", "pubYear", "doi",
                                   "pmid", "isOpenAccess")),
            "hit_count": data.get("hitCount")}


def _clinical_trials(p):
    q = _q(p, "query", "q", "condition")
    data = _get("https://clinicaltrials.gov/api/v2/studies",
                {"query.cond": q, "pageSize": 8, "format": "json",
                 "fields": "NCTId,BriefTitle,OverallStatus,Phase,"
                           "LeadSponsorName,StartDate"}).json()
    out = []
    for s in data.get("studies", [])[:8]:
        proto = s.get("protocolSection") or {}
        ident = proto.get("identificationModule") or {}
        status = proto.get("statusModule") or {}
        design = proto.get("designModule") or {}
        sponsor = proto.get("sponsorCollaboratorsModule") or {}
        out.append({"nct_id": ident.get("nctId"),
                    "title": ident.get("briefTitle"),
                    "status": status.get("overallStatus"),
                    "phases": design.get("phases"),
                    "sponsor": (sponsor.get("leadSponsor") or {}).get("name")})
    return {"studies": out,
            "note": "Reference only, not medical advice."}


def _latlon(p):
    lat, lon = _f(p, "lat", -90, 90), _f(p, "lon", -180, 180)
    if lat is None or lon is None:
        raise ValueError("lat and lon are required")
    return lat, lon


def _nws(p):
    lat, lon = _latlon(p)
    point = _get(f"https://api.weather.gov/points/{lat},{lon}").json()
    props = point.get("properties") or {}
    forecast_url = str(props.get("forecast") or "")
    periods = []
    # Only follow the forecast URL NWS itself returned on its own host.
    if forecast_url.startswith("https://api.weather.gov/"):
        fc = _get(forecast_url).json()
        periods = _rows((fc.get("properties") or {}).get("periods"),
                        ("name", "temperature", "temperatureUnit",
                         "shortForecast", "windSpeed", "windDirection"), 6)
    alerts = _get("https://api.weather.gov/alerts/active",
                  {"point": f"{lat},{lon}"}).json()
    return {"place": ((props.get("relativeLocation") or {})
                      .get("properties") or {}),
            "forecast": periods,
            "alerts": [{"event": (f.get("properties") or {}).get("event"),
                        "headline": (f.get("properties") or {}).get("headline"),
                        "severity": (f.get("properties") or {}).get("severity")}
                       for f in alerts.get("features", [])[:6]],
            "attribution": "National Weather Service (weather.gov)"}


def _census_geo(p):
    address = _q(p, "address", "query", "q")
    data = _get("https://geocoding.geo.census.gov/geocoder/locations/"
                "onelineaddress",
                {"address": address, "benchmark": "Public_AR_Current",
                 "format": "json"}).json()
    matches = ((data.get("result") or {}).get("addressMatches") or [])
    return {"matches": [{"address": x.get("matchedAddress"),
                         "lon": (x.get("coordinates") or {}).get("x"),
                         "lat": (x.get("coordinates") or {}).get("y")}
                        for x in matches[:5]],
            "attribution": "US Census Bureau geocoder"}


def _itunes(p):
    q = _q(p, "query", "q", "term")
    media = str(p.get("media") or "all")
    if media not in ("all", "music", "movie", "podcast", "software",
                     "ebook", "tvShow", "audiobook"):
        media = "all"
    data = _get("https://itunes.apple.com/search",
                {"term": q, "media": media, "limit": 8}).json()
    return {"results": _rows(data.get("results"),
                             ("trackName", "collectionName", "artistName",
                              "kind", "primaryGenreName", "releaseDate",
                              "trackViewUrl", "artworkUrl100"))}


def _anilist(p):
    q = _q(p, "query", "q")
    kind = "MANGA" if str(p.get("kind") or "").lower() == "manga" else "ANIME"
    query = ("query($s:String,$t:MediaType){Page(perPage:8){"
             "media(search:$s,type:$t){id title{romaji english} "
             "format status episodes chapters averageScore genres "
             "siteUrl}}}")
    r = httpx.post("https://graphql.anilist.co",
                   json={"query": query,
                         "variables": {"s": q, "t": kind}},
                   headers=_UA, timeout=20)
    if r.status_code != 200:
        raise RuntimeError(f"AniList HTTP {r.status_code}")
    media = (((r.json().get("data") or {}).get("Page") or {})
             .get("media") or [])
    return {"results": [{"id": x.get("id"),
                         "title": (x.get("title") or {}).get("english")
                         or (x.get("title") or {}).get("romaji"),
                         "format": x.get("format"),
                         "status": x.get("status"),
                         "episodes": x.get("episodes"),
                         "chapters": x.get("chapters"),
                         "score": x.get("averageScore"),
                         "genres": x.get("genres"),
                         "url": x.get("siteUrl")} for x in media]}


def _crates(p):
    q = _q(p, "query", "q")
    data = _get("https://crates.io/api/v1/crates",
                {"q": q, "per_page": 8}).json()
    return {"crates": _rows(data.get("crates"),
                            ("name", "description", "max_version",
                             "downloads", "homepage", "repository"))}


def _rubygems(p):
    q = _q(p, "query", "q")
    data = _get("https://rubygems.org/api/v1/search.json",
                {"query": q}).json()
    return {"gems": _rows(data, ("name", "version", "info", "downloads",
                                 "homepage_uri", "source_code_uri"))}


def _packagist(p):
    q = _q(p, "query", "q")
    data = _get("https://packagist.org/search.json",
                {"q": q, "per_page": 8}).json()
    return {"packages": _rows(data.get("results"),
                              ("name", "description", "downloads",
                               "favers", "repository", "url"))}


def _maven(p):
    q = _q(p, "query", "q")
    data = _get("https://search.maven.org/solrsearch/select",
                {"q": q, "rows": 8, "wt": "json"}).json()
    docs = ((data.get("response") or {}).get("docs") or [])
    return {"artifacts": _rows(docs, ("id", "g", "a", "latestVersion",
                                      "repositoryId", "timestamp"))}


def _nuget(p):
    q = _q(p, "query", "q")
    data = _get("https://azuresearch-usnc.nuget.org/query",
                {"q": q, "take": 8}).json()
    return {"packages": _rows(data.get("data"),
                              ("id", "version", "description",
                               "totalDownloads", "projectUrl"))}


def _dockerhub(p):
    q = _q(p, "query", "q")
    data = _get("https://hub.docker.com/v2/search/repositories/",
                {"query": q, "page_size": 8}).json()
    return {"images": _rows(data.get("results"),
                            ("repo_name", "short_description", "pull_count",
                             "star_count", "is_official"))}


def _gitlab(p):
    q = _q(p, "query", "q")
    data = _get("https://gitlab.com/api/v4/projects",
                {"search": q, "per_page": 8, "visibility": "public",
                 "order_by": "star_count", "sort": "desc"}).json()
    return {"projects": _rows(data, ("name", "path_with_namespace",
                                     "description", "star_count",
                                     "forks_count", "web_url",
                                     "last_activity_at"))}


def _github_repos(p):
    q = _q(p, "query", "q")
    data = _get("https://api.github.com/search/repositories",
                {"q": q, "per_page": 8, "sort": "stars"}).json()
    return {"repositories": [{"name": x.get("full_name"),
                              "description": x.get("description"),
                              "stars": x.get("stargazers_count"),
                              "language": x.get("language"),
                              "license": (x.get("license") or {}).get("spdx_id"),
                              "url": x.get("html_url")}
                             for x in data.get("items", [])[:8]],
            "total": data.get("total_count")}


def _orcid(p):
    q = _q(p, "query", "q", "name")
    r = httpx.get("https://pub.orcid.org/v3.0/search/",
                  params={"q": q, "rows": 8},
                  headers={**_UA, "Accept": "application/json"},
                  timeout=20)
    if r.status_code != 200:
        raise RuntimeError(f"ORCID HTTP {r.status_code}")
    data = r.json()
    return {"researchers": [{"orcid": x.get("orcid-identifier", {})
                             .get("path") if isinstance(
                                 x.get("orcid-identifier"), dict) else None}
                            for x in data.get("result", [])[:8]],
            "total": data.get("num-found")}


def _ror(p):
    q = _q(p, "query", "q")
    data = _get("https://api.ror.org/organizations",
                {"query": q}).json()
    out = []
    for x in data.get("items", [])[:8]:
        names = x.get("names") or []
        label = next((n.get("value") for n in names
                      if "ror_display" in (n.get("types") or [])), None) \
            or (names[0].get("value") if names else x.get("name"))
        out.append({"id": x.get("id"), "name": label,
                    "types": x.get("types"),
                    "country": ((x.get("locations") or [{}])[0]
                                .get("geonames_details") or {})
                    .get("country_name")})
    return {"organizations": out, "attribution": "ROR (CC0)"}


def _datacite(p):
    q = _q(p, "query", "q")
    data = _get("https://api.datacite.org/dois",
                {"query": q, "page[size]": 8}).json()
    out = []
    for x in data.get("data", [])[:8]:
        a = x.get("attributes") or {}
        titles = a.get("titles") or []
        out.append({"doi": a.get("doi"),
                    "title": titles[0].get("title") if titles else None,
                    "publisher": a.get("publisher"),
                    "year": a.get("publicationYear"),
                    "url": a.get("url")})
    return {"works": out}


def _doaj(p):
    q = _q(p, "query", "q")
    data = _get(f"https://doaj.org/api/search/articles/"
                f"{httpx.URL(q).path}", {"pageSize": 8}).json()
    out = []
    for x in data.get("results", [])[:8]:
        b = x.get("bibjson") or {}
        out.append({"title": b.get("title"), "year": b.get("year"),
                    "journal": (b.get("journal") or {}).get("title"),
                    "doi": next((i.get("id") for i in b.get("identifier", [])
                                 if i.get("type") == "doi"), None)})
    return {"articles": out}


def _inaturalist(p):
    q = _q(p, "query", "q")
    data = _get("https://api.inaturalist.org/v1/taxa",
                {"q": q, "per_page": 8}).json()
    return {"species": _rows(data.get("results"),
                             ("id", "name", "preferred_common_name", "rank",
                              "iconic_taxon_name", "observations_count")),
            "attribution": "iNaturalist"}


def _commons(p):
    q = _q(p, "query", "q")
    data = _get("https://commons.wikimedia.org/w/api.php",
                {"action": "query", "format": "json", "list": "search",
                 "srnamespace": 6, "srsearch": q, "srlimit": 8}).json()
    rows = ((data.get("query") or {}).get("search") or [])
    return {"files": [{"title": x.get("title"),
                       "url": "https://commons.wikimedia.org/wiki/"
                              + str(x.get("title", "")).replace(" ", "_")}
                      for x in rows],
            "note": "Check each file license on its Commons page."}


def _conceptnet(p):
    term = re.sub(r"[^A-Za-z0-9 _-]", "", _q(p, "word", "query", "q"))
    slug = term.strip().lower().replace(" ", "_")[:80]
    data = _get(f"https://api.conceptnet.io/c/en/{slug}",
                {"limit": 12}).json()
    edges = []
    for e in data.get("edges", [])[:12]:
        edges.append({
            "relation": (e.get("rel") or {}).get("label"),
            "start": (e.get("start") or {}).get("label"),
            "end": (e.get("end") or {}).get("label"),
            "weight": e.get("weight")})
    return {"term": term, "edges": edges,
            "attribution": "ConceptNet, CC BY-SA"}


def _dbpedia(p):
    q = _q(p, "query", "q")
    data = _get("https://lookup.dbpedia.org/api/search",
                {"query": q, "maxResults": 8, "format": "JSON"}).json()
    docs = data.get("docs") or data.get("results") or []
    out = []
    for x in docs[:8]:
        def first(v):
            return v[0] if isinstance(v, list) and v else v
        out.append({"label": first(x.get("label")),
                    "comment": str(first(x.get("comment")) or "")[:240],
                    "resource": first(x.get("resource"))})
    return {"entities": out, "attribution": "DBpedia, CC BY-SA"}


def _trivia(p):
    amount = int(_f(p, "amount", 1, 10, 5) or 5)
    data = _get("https://opentdb.com/api.php",
                {"amount": amount, "type": "multiple"}).json()
    return {"questions": _rows(data.get("results"),
                               ("category", "difficulty", "question",
                                "correct_answer", "incorrect_answers"), 10),
            "attribution": "Open Trivia Database, CC BY-SA 4.0"}


def _mathjs(p):
    expr = _q(p, "expression", "expr", "query", "q")[:160]
    if not re.fullmatch(r"[0-9+\-*/().,%^ sqrtabsincoetanlogexpPIe]+", expr):
        raise ValueError("expression has characters outside the "
                         "arithmetic allowlist")
    data = _get("https://api.mathjs.org/v4/", {"expr": expr}).text
    return {"expression": expr, "result": data.strip()[:200]}


def _dicebear(p):
    seed = re.sub(r"[^A-Za-z0-9 _-]", "", str(p.get("seed") or "Gody"))[:40]
    style = str(p.get("style") or "bottts-neutral")
    if style not in ("bottts-neutral", "identicon", "initials",
                     "shapes", "rings", "glass"):
        style = "bottts-neutral"
    from urllib.parse import quote
    return {"seed": seed, "style": style,
            "svg_url": f"https://api.dicebear.com/9.x/{style}/svg"
                       f"?seed={quote(seed)}",
            "note": "Check the style license before shipping."}


def _picsum(p):
    page = int(_f(p, "page", 1, 100, 1) or 1)
    data = _get("https://picsum.photos/v2/list",
                {"page": page, "limit": 8}).json()
    return {"photos": _rows(data, ("id", "author", "width", "height",
                                   "url", "download_url"))}


def _chesscom(p):
    user = re.sub(r"[^A-Za-z0-9_-]", "", _q(p, "username", "query", "q"))
    data = _get(f"https://api.chess.com/pub/player/{user.lower()}").json()
    stats = _get(f"https://api.chess.com/pub/player/{user.lower()}"
                 "/stats").json()
    return {"player": {k: data.get(k) for k in
                       ("username", "name", "title", "country",
                        "followers", "url", "joined", "last_online")},
            "ratings": {k: (stats.get(k) or {}).get("last", {}).get("rating")
                        for k in ("chess_rapid", "chess_blitz",
                                  "chess_bullet", "chess_daily")}}


def _lichess(p):
    user = re.sub(r"[^A-Za-z0-9_-]", "", _q(p, "username", "query", "q"))
    data = _get(f"https://lichess.org/api/user/{user}").json()
    perfs = data.get("perfs") or {}
    return {"player": {k: data.get(k) for k in
                       ("id", "username", "title", "url", "createdAt",
                        "seenAt", "playTime")},
            "ratings": {k: (perfs.get(k) or {}).get("rating")
                        for k in ("rapid", "blitz", "bullet",
                                  "classical", "puzzle")}}



_IMPL = {
    "mymemory_translate": _mymemory,
    "languagetool_check": _languagetool,
    "wikipedia": _wikipedia,
    "wikidata": _wikidata,
    "duckduckgo_answers": lambda p: {
        "results": duckduckgo_search(_q(p, "query", "q"))},
    "dictionary": _dictionary,
    "openlibrary": _openlibrary,
    "crossref": _crossref,
    "semantic_scholar": _semantic_scholar,
    "arxiv": _arxiv,
    "frankfurter_fx": _frankfurter,
    "imagga_tags": _imagga,
    "removebg": _removebg,
    "photoroom_sandbox": _photoroom,
    "voicerss_tts": _voicerss,
    "brave_search": _brave,
    "llamaparse": _llamaparse,
    # Cycle 5
    "nominatim_geocode": _nominatim,
    "nager_holidays": _nager,
    "open_food_facts": _open_food_facts,
    "pubmed_search": _pubmed,
    "openalex_works": lambda p: {
        "works": openalex_search(_q(p, "query", "q"), 8)},
    "hackernews_search": lambda p: {
        "results": hackernews_search(_q(p, "query", "q"), 8)},
    "stackexchange_search": _stackexchange,
    "npm_package_search": _npm,
    "pypi_package": _pypi,
    "qr_code": _qr,
    "color_palette": _color,
    "iconify_search": _iconify,
    "sunrise_sunset": _sunrise,
    "usgs_earthquakes": _usgs,
    "openfda_drug": _openfda,
    "musicbrainz_search": _musicbrainz,
    "tvmaze_search": _tvmaze,
    "openverse_media": _openverse,
    "purgomalum_filter": _purgomalum,
    "local_text_nlp": _local_nlp,
    "mempool_bitcoin": _mempool,
    "internet_archive_search": _archive,
    "gbif_species": _gbif,
    "nasa_apod": _nasa,
    "openaq_air": _openaq,
    "usda_fooddata": _usda,
    # Dec 20 late keyless
    "datamuse_words": _datamuse, "gutendex_books": _gutendex,
    "poetrydb_poems": _poetrydb, "europe_pmc": _europe_pmc,
    "clinical_trials": _clinical_trials, "nws_weather": _nws,
    "census_geocoder": _census_geo, "itunes_search": _itunes,
    "anilist_search": _anilist, "crates_search": _crates,
    "rubygems_search": _rubygems, "packagist_search": _packagist,
    "maven_search": _maven, "nuget_search": _nuget,
    "dockerhub_search": _dockerhub, "gitlab_projects": _gitlab,
    "github_repos": _github_repos, "orcid_search": _orcid,
    "ror_orgs": _ror, "datacite_search": _datacite,
    "doaj_search": _doaj, "inaturalist_taxa": _inaturalist,
    "wikimedia_commons": _commons, "conceptnet_lookup": _conceptnet,
    "dbpedia_lookup": _dbpedia, "open_trivia": _trivia,
    "mathjs_eval": _mathjs, "dicebear_avatar": _dicebear,
    "picsum_photos": _picsum, "chesscom_player": _chesscom,
    "lichess_player": _lichess,
}
