"""v36 Species + Planet-Fit Characters + Five Genre Flagships locks.

James Dec 24, 2026: monsters, aliens, vampires, fantasy/sci-fi
characters, planet-fit not just humans, mixed ancestry, detailed
cool citizens; plus five genre flagship planets in the spirit of
classic storybook musical / creature-adventure / heartfelt family
animation and bright + moody superhero cities, called something
else, similar genre characters only. IP boundary: no studio,
franchise or character names in app UI; original coined species,
cast, looks, powers, emblems, places and plots.
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[3]
WEB = ROOT / "apps" / "web"


def read(p: pathlib.Path) -> str:
    return p.read_text(encoding="utf-8", errors="ignore")


SPECIES = read(WEB / "lib" / "speciesV36.ts")
FLAGSHIPS = read(WEB / "lib" / "genreFlagshipsV36.ts")
PANEL = read(WEB / "components" / "SpeciesPanel.tsx")
PORTRAIT = read(WEB / "components" / "SpeciesPortrait.tsx")
CLIENT = read(WEB / "components" / "GenreFlagshipClient.tsx")
MANUAL = read(WEB / "lib" / "manual.ts")

SLUGS = ["storybook-crown-kingdom", "moonrise-adventure-isles",
         "heartlight-animation-vale", "starshield-champions-city",
         "nightbanner-guardians-metropolis", "aurelion-empyrean",
         "emberfall-abyss", "valstorm-reach"]
NAMES = ["Storybook Crown Kingdom", "Moonrise Adventure Isles",
         "Heartlight Animation Vale", "Starshield Champions City",
         "Nightbanner Guardians Metropolis", "Aurelion Empyrean",
         "Emberfall Abyss", "Valstorm Reach"]


def test_species_taxonomy_breadth():
    ids = re.findall(r'\{ id: "([a-z]+)", name:', SPECIES)
    assert len(ids) >= 40, ids
    for needed in ("human", "velkarin", "luparion", "drakhari", "sylvaris",
                   "faelune", "brammok", "tinkletop", "ghorath", "gribble",
                   "mossback", "umbragon", "zorvani", "ktharr", "saurivane",
                   "aquilon", "meralune", "centauris", "faunwick",
                   "minothane", "phoenixara", "gryphane", "glooper",
                   "sporeling", "crystallon", "starwoven", "voidling",
                   "spectrelle", "mechanox", "cyberlyn", "kaijune",
                   "frostmane", "dunewhisper", "thornbriar", "mothlume",
                   "owlaris", "foxember", "bearmount", "wizardkind",
                   "knightvale", "seasalt", "gloomfang", "patchwork"):
        assert needed in ids, needed
    # Plain descriptors present for James's asks.
    for word in ("vampire-kind", "were-creature", "dragonkin", "alien",
                 "monster kind", "mermaid-kind", "centaur-kind",
                 "minotaur-kind", "robot/android", "cyborg", "kaiju",
                 "ghost/spirit", "crystal being", "star being",
                 "mixed ancestry", "mixed-ancestry"):
        assert word in SPECIES, word
    # Family-safe vampire/horror boundary, no gore/occult instructions.
    assert "moon-tea" in SPECIES
    assert "family-safe" in SPECIES


def test_planet_fit_and_hybrid_logic():
    for token in ("planetSpeciesMix", "planetRealms", "citizenSpecies",
                  "forceFamilyId", "heritage", "isHybrid", "isHuman",
                  "Horror Planets", "TV Cartoon Planets",
                  "SPECIES_CREDITS_NOTE", "owner James is always free",
                  "Credit Pack Store"):
        assert token in SPECIES, token
    # Anatomy breadth for detailed portraits.
    for feat in ("wings-bat", "horns", "antennae", "third-eye", "fangs",
                 "beak", "snout", "mane", "feathers", "scales", "fur",
                 "crystal", "robot", "ghost", "mushroom", "slime",
                 "halo", "fins", "gills", "crest", "spikes", "shell",
                 "claws", "hooves", "tail-fin", "ears-long"):
        in_portrait = feat in PORTRAIT or (
            feat == "third-eye" and "threeEyes" in PORTRAIT)
        assert feat in SPECIES and in_portrait, feat
    for plan in ("biped", "quadruped", "serpentine", "floating",
                 "mech", "blob"):
        assert plan in SPECIES, plan


def test_species_panel_mounted_every_planet():
    plus = read(WEB / "components" / "PlanetDetailPlusPanel.tsx")
    assert "SpeciesPanel" in plus
    assert "Who lives here" in PANEL
    assert "not just humans" in PANEL
    scene = read(WEB / "lib" / "planetScene.ts")
    assert "citizenSpecies" in scene and "speciesLabel" in scene
    stage = read(WEB / "components" / "AvatarMovementStage.tsx")
    assert "speciesLabel" in stage
    creator = read(WEB / "components" / "AvatarCompanionCreatorClient.tsx")
    assert "CREATOR_SPECIES_OPTIONS" in creator


def test_eight_flagships_complete_packages():
    for slug, name in zip(SLUGS, NAMES):
        assert slug in FLAGSHIPS and name in FLAGSHIPS
        page = read(WEB / "app" / "(user)" / slug / "page.tsx")
        assert "GenreFlagshipClient" in page
        assert "CreditPackStore" in page
        assert f'returnTo="/{slug}"' in page
    # Each flagship: core, districts, cast, villain, chapters, quests.
    assert FLAGSHIPS.count('core: { name: "') == 8
    assert FLAGSHIPS.count('villain: { name: "') == 8
    assert FLAGSHIPS.count('moonClue: "') == 8
    assert FLAGSHIPS.count('theaterTie: "') == 8
    assert FLAGSHIPS.count('miniGame: "') == 8
    assert FLAGSHIPS.count('kindEnding: "') == 8
    for token in ("AvatarMovementStage", "SpeciesPanel", "SpeciesPortrait",
                  "LivingFace", "Three Hidden Moons",
                  "Credits shown first, success-only, owner James free",
                  "exact 1,000,153"):
        assert token in CLIENT, token
    # Nav + voice routes for all five.
    for f in ("Sidebar.tsx", "BottomNav.tsx"):
        nav = read(WEB / "components" / f)
        for slug in SLUGS:
            assert f'"/{slug}"' in nav, (f, slug)
    voice = read(WEB / "lib" / "voiceCommands.ts")
    for slug in SLUGS:
        assert slug in voice, slug


def test_ip_boundary_no_studio_or_franchise_names_in_ui():
    banned = ["disney", "dreamworks", "pixar", "marvel", "dc comics",
              "mickey", "elsa", "shrek", "donkey kong", "buzz lightyear",
              "woody", "iron man", "captain america", "thor ", "odin", "loki", "freya", "valhalla", "ragnarok", "hulk",
              "batman", "superman", "wonder woman", "the flash",
              "aquaman", "spider-man", "spiderman", "avengers",
              "justice league", "hogwarts", "harry potter"]
    ui_files = [SPECIES, FLAGSHIPS, PANEL, PORTRAIT, CLIENT, MANUAL]
    for slug in SLUGS:
        ui_files.append(read(WEB / "app" / "(user)" / slug / "page.tsx"))
    blob = "\n".join(ui_files).lower()
    for word in banned:
        assert word not in blob, word
    assert "broad genre feeling only" in CLIENT
    assert "never copied" in MANUAL or "never copied" in CLIENT


def test_manual_and_version_v36():
    assert 'id: "species"' in MANUAL
    assert 'id: "genre-flagships"' in MANUAL
    for name in NAMES:
        assert name in MANUAL, name
    version = read(WEB / "lib" / "version.ts")
    sw = read(WEB / "public" / "sw.js")
    assert "v38-2026-12-24-starphone-friends-map-flight-coop" in version
    assert "v38-2026-12-24-starphone-friends-map-flight-coop" in sw
    assert "1,000,153" in version


def test_original_emblems_and_costumes_everywhere():
    emblem = read(WEB / "lib" / "emblemCostumeV36.ts")
    badge = read(WEB / "components" / "EmblemBadge.tsx")
    forge = read(WEB / "components" / "EmblemCostumeForge.tsx")
    for token in ("EMBLEM_SHAPES", "EMBLEM_GLYPHS", "emblemFor",
                  "costumeFor", "COSTUME_VARIANTS", "speciesFit",
                  "negativeSpace", "wardrobe",
                  "superhero logos, chest symbols"):
        assert token in emblem, token
    for shape in ("round shield", "banner shield", "ring seal",
                  "diamond crest", "crescent seal", "starburst medallion",
                  "leaf crest", "wave seal", "gear medallion",
                  "lantern seal", "comet crest", "paw medallion"):
        assert shape in emblem, shape
    for variant in ("hero battle", "civilian day", "stealth night",
                    "formal ceremony", "festival celebration",
                    "work shift", "rain patrol", "storybook ball"):
        assert variant in emblem, variant
    # Species-fit uniform details.
    for fit in ("wing slits", "tail opening", "horn-polished",
                "gill vents", "antennae light caps", "hoof guards"):
        assert fit in emblem, fit
    assert "EmblemBadge" in badge or "emblem" in badge.lower()
    # Forge: credits, trademark check, export honesty, marketplace.
    for token in ("emblem-forge", "costume-forge", "BLOCKED",
                  "1024×1024", "not labelled 4K", "90%",
                  "Preview free"):
        assert token in forge, token
    # Mounted: flagship client + avatar creator; citizens carry emblems.
    assert "EmblemCostumeForge" in CLIENT
    assert "Our own logo" in CLIENT
    creator = read(WEB / "components" / "AvatarCompanionCreatorClient.tsx")
    assert "EmblemCostumeForge" in creator
    assert "EmblemBadge" in PANEL and "Own emblem" in PANEL
    tools = read(ROOT / "apps" / "api" / "routers" / "tools.py")
    assert '"emblem-forge"' in tools and '"costume-forge"' in tools
    assert "Our own logos and uniforms" in MANUAL


def test_story_loot_every_planet():
    loot = read(WEB / "lib" / "storyLootV36.ts")
    panel = read(WEB / "components" / "StoryLootPanel.tsx")
    for cat in ("weapon", "power", "skill", "armor", "costume",
                "emblem", "companion", "consumable", "relic", "ship",
                "home", "material", "key"):
        assert f'"{cat}"' in loot, cat
    for src in ("main chapter", "side quest", "citizen mini-quest",
                "exploration pickup", "boss/rival arc", "mini-game"):
        assert src in loot, src
    for rarity in ("common", "uncommon", "rare", "epic",
                   "legendary", "mythic"):
        assert rarity in loot, rarity
    for token in ("planetLootTable", "account-bound", "tradableUnique",
                  "no gambling", "no paid loot boxes",
                  "no pay-to-win", "Picking up, equipping and learning",
                  "owner James everything free"):
        assert token in loot, token
    for token in ("Story loot", "Pick up for avatar", "Companion fetch",
                  "loot-upgrade", "inventory", "Already in your collection"):
        assert token in panel, token
    plus = read(WEB / "components" / "PlanetDetailPlusPanel.tsx")
    assert "StoryLootPanel" in plus
    assert "StoryLootPanel" in CLIENT
    tools = read(ROOT / "apps" / "api" / "routers" / "tools.py")
    assert '"loot-craft"' in tools and '"loot-upgrade"' in tools
    assert 'id: "story-loot"' in MANUAL


def test_checkpoints_health_mana_leveling():
    lib = read(WEB / "lib" / "storyProgressV36.ts")
    panel = read(WEB / "components" / "StoryProgressPanel.tsx")
    for token in ("CHECKPOINT_NAMES", "Prologue Shrine",
                  "Resolution Epilogue Shrine", "grantXp", "upgradeBar",
                  "maxHp", "maxMana", "spendMana", "applyDamage",
                  "applyHeal", "regen", "respawnAtCheckpoint",
                  "claimedXp", "Everything still costs credits other than for James",
                  "never double-charged"):
        assert token in lib, token
    for token in ("Story checkpoints", "Health", "Mana (powers)",
                  "Your avatar", "Your companion", "Upgrade health bar",
                  "Upgrade mana bar", "story-checkpoint", "power-use",
                  "heal-service", "progressbar", "checkpoint respawn"):
        assert token in panel, token
    plus = read(WEB / "components" / "PlanetDetailPlusPanel.tsx")
    assert "StoryProgressPanel" in plus
    assert "StoryProgressPanel" in CLIENT
    tools = read(ROOT / "apps" / "api" / "routers" / "tools.py")
    for rid in ('"story-checkpoint"', '"power-use"', '"heal-service"'):
        assert rid in tools, rid
    assert 'id: "checkpoints-health-mana"' in MANUAL


def test_species_homeworlds_themes_unique_clothing():
    for token in ('"cloverkin"', '"elderwyrm"', "leprechaun-kind",
                  "full dragon citizens", "planetTheme", "homeworld",
                  "majority", "Mixed-ancestry world", "themeName",
                  "minority districts"):
        assert token in SPECIES, token
    emblem = read(WEB / "lib" / "emblemCostumeV36.ts")
    for token in ("clothingFingerprint", "top:", "bottom:", "hat:",
                  "gloves:", "jewelry:", "pattern:"):
        assert token in emblem, token
    assert "planetTheme" in PANEL and "Planet theme" in PANEL
    assert "Clothing (unique to" in PANEL
    assert "49 original species families" in MANUAL
    assert "homeworld" in MANUAL


def test_mythology_flagships_respectful_original():
    for token in ("Heaven Planet", "Hell Planet", "Northern Gods Planet",
                  "Radiant Sovereign", "Infernal Sovereign",
                  "Hrafnvald One-Eye", "Sigurd Stormcaller",
                  "Fenrik Quickgrin", "Astrid Bloomshield",
                  "fate-weaver", "sky-rider",
                  "not a claim about any real faith", "no scripture",
                  "no gore", "real occult", "reduced scares",
                  "instant exit", "redemption", "original counterparts"):
        assert token in FLAGSHIPS, token
    for fam in ('"aurelune"', '"emberfiend"', '"cinderghoul"',
                '"runestorm"', "angel-kind", "demon-kind", "ghoul-kind",
                "northern god-kind"):
        assert fam in SPECIES, fam
    for phrase in ("heaven planet", "hell planet", "northern gods planet"):
        assert phrase in MANUAL.lower(), phrase


def test_character_genre_research_program():
    research = read(WEB / "lib" / "characterResearchV36.ts")
    assert research.count('genre: "') >= 40
    for genre in ("storybook musical", "creature-comedy",
                  "heartfelt family emotion", "superhero", "noir",
                  "cyberpunk", "steampunk", "mecha", "kaiju",
                  "western", "pirate", "martial arts", "musical",
                  "racing", "slice-of-life", "romance", "mystery",
                  "satire", "anime-inspired", "underwater",
                  "space opera", "mythology", "cartoon"):
        assert genre in research, genre
    for token in ("RESEARCH_DIMENSIONS", "TRANSFORMATION_RULES",
                  "citizenArchetype", "silhouette", "faceHair",
                  "outfitGrammar", "emblem", "storyFunction",
                  "Rejected too-close", "broad genre"):
        assert token in research, token
    assert "citizenArchetype" in SPECIES and "archetype" in SPECIES
    assert "Character archetype" in PANEL
    assert "research program" in MANUAL
