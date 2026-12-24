"""v39 full-scan source locks (Dec 24, 2026).

Static, read-only subset of scripts/full-scan-v39.mjs: flagship +
href routes, exact/stale planet-count copy, credit-registry parity,
tier/pack parity, Theater counts, PWA manifest/SW agreement, public
docs closure + owner gate evidence, single alembic head.

No app imports, no DB, no network, no Stripe. Robust to parallel
edits: the service-worker version is asserted to MATCH
apps/web/lib/version.ts, never to equal a hard-coded v39 string.
A failure here on a mid-integration tree means that surface has not
landed yet (see the scan script's timestamped report), not that the
test should be weakened.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
WEB = ROOT / "apps" / "web"
SKIP_DIRS = {"node_modules", ".next", "__pycache__", ".git", ".venv", "venv",
             "site-packages"}


def read(rel: str) -> str:
    p = ROOT / rel
    return p.read_text(encoding="utf-8", errors="replace") if p.exists() else ""


def walk(rel: str, suffixes: tuple[str, ...]) -> list[Path]:
    base = ROOT / rel
    if not base.exists():
        return []
    return sorted(
        p for p in base.rglob("*")
        if p.is_file() and p.suffix in suffixes
        and not (set(p.parts) & SKIP_DIRS)
    )


def routes() -> tuple[set[str], set[str]]:
    def derive(page: Path) -> str:
        rel = page.parent.relative_to(WEB / "app")
        segs = [s for s in rel.parts
                if s not in (".",) and not (s.startswith("(") and s.endswith(")"))
                and not s.startswith("@")]
        return "/" + "/".join(segs)

    pages = {derive(p) for p in walk("apps/web/app", (".tsx",))
             if p.name == "page.tsx"}
    apis = {derive(p) for p in walk("apps/web/app/api", (".ts",))
            if p.name == "route.ts"}
    return pages, apis


def resolves(href: str, pages: set[str], apis: set[str]) -> bool:
    clean = re.split(r"[?#]", href)[0].rstrip("/") or "/"
    if clean in {"/robots.txt", "/sitemap.xml", "/manifest.webmanifest",
                 "/sw.js", "/favicon.ico"}:
        return True
    for route in pages | apis:
        if route == "/":
            if clean == "/":
                return True
            continue
        pattern = "^" + "".join(
            r"(?:/.*)?" if re.fullmatch(r"\[\[\.\.\..+\]\]", seg)
            else r"/.+" if re.fullmatch(r"\[\.\.\..+\]", seg)
            else r"/[^/]+" if re.fullmatch(r"\[.+\]", seg)
            else "/" + re.escape(seg)
            for seg in route.split("/") if seg
        ) + "$"
        if re.match(pattern or r"^/$", clean):
            return True
    public = WEB / "public" / clean.lstrip("/")
    return public.is_file()


# ---------------------------------------------------------------- routes
FLAGSHIPS = [
    "aurelion-empyrean", "emberfall-abyss", "valstorm-reach",
    "storybook-crown-kingdom", "moonrise-adventure-isles",
    "heartlight-animation-vale", "starshield-champions-city",
    "nightbanner-guardians-metropolis", "magic-theater-planet",
    "starwire", "search-planet", "starquest", "magic-pot-world",
    "team-magic-avenge", "magic-royale", "starphone", "manual",
    "pricing", "legal/refunds",
]


def test_flagship_routes_exist():
    pages, _ = routes()
    missing = [f"/{s}" for s in FLAGSHIPS if f"/{s}" not in pages]
    assert not missing, f"missing flagship routes: {missing}"
    assert "/update" in pages
    assert "/owner/assistant" in pages  # Sovereign


def test_internal_href_literals_resolve():
    pages, apis = routes()
    assert len(pages) > 100, f"suspiciously few page routes: {len(pages)}"
    missing: dict[str, list[str]] = {}
    files = walk("apps/web/app", (".tsx", ".ts")) + \
        walk("apps/web/components", (".tsx", ".ts"))
    for f in files:
        text = f.read_text(encoding="utf-8", errors="replace")
        for m in re.finditer(r'href\s*(?:=|:)\s*"(/[^"]*)"', text):
            href = m.group(1)
            if "${" in href:
                continue  # template hrefs: covered by the node scan
            if not resolves(href, pages, apis):
                line = text[:m.start()].count("\n") + 1
                missing.setdefault(href, []).append(
                    f"{f.relative_to(ROOT)}:{line}")
    assert not missing, f"href targets with no route: {missing}"


# ---------------------------------------------------------------- counts
def _copy_corpus() -> list[tuple[Path, str]]:
    files = (walk("apps/web/app", (".tsx", ".ts"))
             + walk("apps/web/components", (".tsx", ".ts"))
             + walk("apps/web/lib", (".ts", ".tsx")))
    out = [(f, f.read_text(encoding="utf-8", errors="replace"))
           for f in files if f.name != "version.ts"]
    manifest = WEB / "public" / "manifest.webmanifest"
    if manifest.exists():
        out.append((manifest, manifest.read_text(encoding="utf-8")))
    return out


def test_exact_planet_count_strings_present():
    corpus = "\n".join(text for _, text in _copy_corpus())
    for exact in ("1,000,153", "250,153", "200,614", "49,539",
                  "80,000", "26,000"):
        assert re.search(rf"(?<![0-9,]){exact}(?![0-9])", corpus), \
            f"exact count {exact} missing from user-facing copy"
    assert "1,000,153" in read("apps/web/public/manifest.webmanifest")


def test_no_stale_planet_totals_in_user_facing_surfaces():
    # Excludes version.ts history, docs and tests. Historical/corrected
    # mentions are allowed; a bare stale total (even in a comment on a
    # user-facing surface file) is not — the stale-copy wave owns fixes.
    historical = re.compile(
        r"stale|corrected|formerly|previously|old total|no longer", re.I)
    hits = []
    for f, text in _copy_corpus():
        for i, line in enumerate(text.splitlines(), 1):
            for stale in ("50,153", "23,068", "10,246", "200,153", "150,153"):
                if re.search(rf"(?<![0-9,]){stale}(?![0-9])", line) \
                        and not historical.search(line):
                    hits.append(f"{f.relative_to(ROOT)}:{i} [{stale}]")
    assert not hits, f"stale planet totals remain: {hits}"


# ---------------------------------------------------------------- credits
def _py_dict(text: str, name: str) -> dict[str, float]:
    start = text.index(name)
    open_at = text.index("{", start)
    depth = 0
    for end in range(open_at, len(text)):
        if text[end] == "{":
            depth += 1
        elif text[end] == "}":
            depth -= 1
            if depth == 0:
                body = re.sub(r"#[^\n]*", "", text[open_at:end + 1])
                return {k: float(v) for k, v in
                        re.findall(r'"([a-z0-9_]+)"\s*:\s*(\d+(?:\.\d+)?)',
                                   body)}
    raise AssertionError(f"unterminated dict {name}")


def test_credit_registry_parity_py_ts():
    py = _py_dict(read("apps/api/core/credits.py"), "CREDIT_COSTS")
    ts = {a: float(c) for a, c in re.findall(
        r'action:\s*"([a-z0-9_]+)"[^}]*?baseCost:\s*(\d+)',
        read("apps/web/lib/creditPolicy.ts"))}
    assert len(py) >= 50, f"CREDIT_COSTS parse too small: {len(py)}"
    assert py == ts, (
        f"only py={sorted(set(py) - set(ts))} "
        f"only ts={sorted(set(ts) - set(py))} "
        f"cost diffs={ {k: (py[k], ts[k]) for k in py.keys() & ts.keys() if py[k] != ts[k]} }")
    assert py["party_host"] == ts["party_host"] == 2  # one party price


def test_tiers_and_packs_parity():
    ids = ["starter", "creator", "pro", "studio", "universe", "multiverse"]
    expect_cents = dict(zip(ids, [500, 1000, 2000, 5000, 7000, 10000]))
    expect_credits = dict(zip(ids, [500, 1500, 4000, 10000, 15000, 30000]))
    expect_planets = dict(zip(ids, [1000, 5000, 15000, 30000, 45000, None]))

    plans = read("apps/api/core/plans.py")
    for tier_id, cents in expect_cents.items():
        m = re.search(rf"{tier_id.upper()}_PRICE_CENTS\s*=\s*(\d+)", plans)
        assert m and int(m.group(1)) == cents, f"api price {tier_id}"

    monthly = _py_dict(read("apps/api/core/credits.py"), "MONTHLY_CREDITS")
    tiers_ts = read("apps/web/lib/tiers.ts")
    for tier_id in ids:
        assert monthly[tier_id] == expect_credits[tier_id], tier_id
        block = re.search(
            rf'id:\s*"{tier_id}",[\s\S]{{0,400}}?planets:\s*(null|\d+)',
            tiers_ts)
        assert block, f"web tier block {tier_id}"
        seg = block.group(0)
        assert int(re.search(r"price:\s*(\d+)", seg).group(1)) * 100 \
            == expect_cents[tier_id], f"web price {tier_id}"
        assert int(re.search(r"monthlyCredits:\s*(\d+)", seg).group(1)) \
            == expect_credits[tier_id], f"web credits {tier_id}"
        planets = None if block.group(1) == "null" else int(block.group(1))
        assert planets == expect_planets[tier_id], f"web planets {tier_id}"

    web_packs = [(int(c), int(p) * 100) for c, p in re.findall(
        r"\{\s*credits:\s*(\d+),\s*price:\s*(\d+)\s*\}", tiers_ts)]
    pack_body = re.search(r"CREDIT_PACKS[^=]*=\s*\{([^}]*)\}",
                          read("apps/api/core/credits.py")).group(1)
    api_packs = [(int(c), int(p)) for c, p in
                 re.findall(r"(\d+)\s*:\s*(\d+)", pack_body)]
    assert len(web_packs) == len(api_packs) == 10
    assert web_packs == api_packs


# ---------------------------------------------------------------- theater
def _block(text: str, name: str, next_name: str | None) -> str:
    start = re.search(rf"^{name}\b", text, re.M).start()
    if next_name is None:
        return text[start:]
    return text[start:re.search(rf"^{next_name}\b", text[start:], re.M)
                .start() + start]


def test_theater_counts_and_party_price():
    th = read("apps/api/core/theater.py")
    legal = _block(th, "LEGAL_CATALOG", "ORIGINALS")
    originals = _block(th, "ORIGINALS", "FREE_NETWORKS")
    networks = _block(th, "FREE_NETWORKS", None)

    legal_ids = re.findall(r'"id":\s*"(legal-[^"]+)"', legal)
    assert len(legal_ids) == 13, legal_ids
    assert len(re.findall(r'"is_4k":\s*True', legal)) == 1
    assert re.search(r'"title":\s*"Sintel"[\s\S]{0,600}?"is_4k":\s*True',
                     legal), "the one true-4K title must be Sintel"
    assert len(re.findall(r'"playable":\s*"canvas_animation"',
                           originals)) == 8
    total_nets = len(re.findall(r'_net\("', networks))
    inside = len(re.findall(r'mode\s*=\s*"inside_watchable_source"',
                             networks))
    assert (total_nets, total_nets - inside, inside) == (14, 12, 2), \
        (total_nets, inside)
    client = read("apps/web/components/MagicTheaterClient.tsx")
    assert "2 credits base" in client or "party host base 2" in client


# ---------------------------------------------------------------- PWA/docs
def test_manifest_and_service_worker_agree():
    manifest = json.loads(read("apps/web/public/manifest.webmanifest"))
    for field in ("name", "short_name", "start_url", "display", "icons",
                  "theme_color", "background_color"):
        assert field in manifest, f"manifest missing {field}"
    assert manifest["icons"], "manifest has no icons"
    for icon in manifest["icons"]:
        assert (WEB / "public" / icon["src"].lstrip("/")).is_file(), icon
    sw_ts = re.search(r'SW_VERSION\s*=\s*"([^"]+)"',
                      read("apps/web/lib/version.ts"))
    sw_js = re.search(r'SW_VERSION\s*=\s*"([^"]+)"',
                      read("apps/web/public/sw.js"))
    assert sw_ts and sw_js, "SW_VERSION missing on one side"
    assert sw_ts.group(1) == sw_js.group(1), \
        f"SW mismatch: version.ts={sw_ts.group(1)} sw.js={sw_js.group(1)}"


def test_public_docs_closed_and_owner_gate_source_evidence():
    main = read("apps/api/main.py")
    for key in ("docs_url", "redoc_url", "openapi_url"):
        assert re.search(rf"{key}\s*=.*\bNone\b", main), \
            f"{key} is never None (docs would stay public)"
    middleware = read("apps/web/middleware.ts")
    assert "/owner" in middleware and 'role !== "owner"' in middleware
    owner_layout = read("apps/web/app/(owner)/layout.tsx")
    assert 'session.role !== "owner"' in owner_layout
    security = read("apps/api/core/security.py")
    assert "def require_owner" in security and "HTTP_403_FORBIDDEN" in security
    owner_router = read("apps/api/routers/owner.py")
    assert "Depends(require_owner)" in owner_router


def test_alembic_single_head():
    files = walk("packages/db/alembic/versions", (".py",))
    assert files, "no alembic versions found"
    revisions, downs = {}, {}
    for f in files:
        text = f.read_text(encoding="utf-8", errors="replace")
        rev = re.search(r'^revision(?::[^=]+)?\s*=\s*["\']([^"\']+)["\']',
                        text, re.M)
        down = re.search(r"^down_revision(?::[^=]+)?\s*=\s*(.+)$",
                         text, re.M)
        assert rev, f"no revision in {f.name}"
        assert rev.group(1) not in revisions, f"duplicate {rev.group(1)}"
        revisions[rev.group(1)] = f.name
        downs[rev.group(1)] = None if down and "None" in down.group(1) \
            else re.search(r'["\']([^"\']+)["\']', down.group(1)).group(1)
    heads = [r for r in revisions if r not in set(downs.values())]
    assert len(heads) == 1, f"alembic heads: {heads}"
    missing = [d for d in downs.values() if d and d not in revisions]
    assert not missing, f"down_revision targets missing: {missing}"
