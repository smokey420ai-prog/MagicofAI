/* Deep Detail system (Dec 23, 2026 6:44 PM EST — James: "Keep
 * working on it add more details and more features and skills to
 * everything including the characters and citizens then after
 * you're done start completely building the app and website put
 * lots of detail in each character and citizen and planet").
 *
 * Deterministic seeded deep detail for every citizen/character and
 * every one of the 1,000,153 planets — same seed, same person, same
 * planet, every session. Instantiated when viewed; dormant citizens
 * summarized. HONEST: generated detail combinations + handcrafted
 * flagships, never claimed hand-authored per citizen. Original
 * names/designs/cultures only. Browsing detail is free; actions
 * (talk/quest/create) cost credits per existing table, owner free. */

import { planetHash, citizenIdentity, type PlanetClass, type SkillDef } from "./planetPackage";

function rng(seed: string) {
  let a = planetHash(seed) || 1;
  return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return ((a >>> 0) % 100000) / 100000; };
}
const pick = <T,>(r: () => number, arr: readonly T[]): T => arr[Math.floor(r() * arr.length) % arr.length];
function pickDistinct<T>(r: () => number, arr: readonly T[], n: number): T[] {
  const out: T[] = []; const seen = new Set<number>(); let guard = 0;
  while (out.length < Math.min(n, arr.length) && guard++ < 200) {
    const i = Math.floor(r() * arr.length) % arr.length;
    if (!seen.has(i)) { seen.add(i); out.push(arr[i]); }
  }
  return out;
}
const FIRST = ["Astra","Briar","Cosmo","Della","Ember","Fable","Glimmer","Halo","Ivo","Juniper","Koda","Luma","Mica","Nova","Ondine","Pippa","Quill","Runa","Solace","Tillo","Uma","Vesper","Wren","Yara","Zephyr","Clover","Dario","Elowen","Fenwick","Marigold","Sable","Orin","Tansy","Rook","Alder","Vela","Moss","Indigo","Perrin","Saffron"];

/* ---------------- Citizen / character deep detail ---------------- */

const SPECIES = ["human starfarer","elf-eared forest kin","crystal-skinned prism folk","small horned ember kin","aquatic pearl folk","feather-crested sky kin","brass-and-bone clockwork android","soft clay golem folk","fox-eared meadow kin","nebula-touched void kin","mushroom-cap garden folk","luminous moth kin"];
const BUILDS = ["tall and willowy","short and sturdy","athletic and quick","round and huggable","lanky with long fingers","broad-shouldered and gentle","tiny but mighty","graceful dancer's build"];
const FACES = ["warm round face, laugh lines","sharp cheekbones, thoughtful brow","freckled nose, bright grin","calm oval face, sleepy eyes","scar through one eyebrow, kind smile","dimples and a determined chin","wise lined face, sparkling eyes","youthful face, curious expression"];
const HAIR = ["silver braid threaded with star beads","wild violet curls","shaved sides, teal topknot","long auburn waves","bald with glowing scalp runes","mint-green bob with brass clips","black locs with comet charms","fluffy white cloud-hair","pink twin buns","copper mohawk, soft edges","midnight hair that shimmers like nebula","leaf-green hair with tiny flowers"];
const EYES = ["amber eyes that glow at dusk","one blue eye, one gold","deep violet eyes","starfield-black eyes with white specks","emerald eyes, cat-slit pupils","warm brown eyes behind round glasses","crystal-pale eyes","sunset-orange eyes"];
const SKIN = ["warm bronze skin","deep umber skin with gold freckles","pale moonlit skin","soft lavender skin","teal-tinted skin with scale shimmer","rosy tan skin","ash-grey skin with ember cracks that glow when laughing","cream skin with constellation moles"];
const PATTERNS = ["faint constellation freckles across the shoulders","swirling henna-style star maps on both arms","glowing circuit filigree on one hand","leaf-vein patterns along the neck","tiny moon-phase tattoos up one forearm","crystal freckles that chime softly","wave-line markings on the ankles","none — prefers plain and proud"];
const OUTFITS = ["layered traveler's coat with 12 pockets","festival robes in planet palette","workshop apron over star-print shirt","royal-ish cape over comfy boots","sailor jacket and rolled trousers","gardener's overalls with seed pouches","scholar's vest and floating scarf","racer leathers with glow stripes","cozy knitted sweater, too-long sleeves","armor-polished ceremonial jacket","patchwork cloak of story-cloth squares","neon-trim streetwear and hover sneakers"];
const ACCESSORIES = ["brass compass that points to friends","tiny orbiting moon earring","tool belt with a singing wrench","scarf knitted by a grandparent","glowing orb staff, pocket-sized","satchel of emergency snacks","hat with a living feather","wristband of woven comet thread","monocle that shows star charts","backpack shaped like a small house"];
const EFFECTS = ["trail of soft sparkles when excited","gentle aurora halo in the rain","footsteps leave brief glowing prints","hair floats slightly, as if underwater","laughter makes nearby lanterns brighten","shadow is shaped like a friendly dragon","voice harmonizes faintly with itself","small fireflies follow at dusk"];
const VOICES = ["warm storyteller alto","bright quicksilver soprano","deep calm bass","cheerful tenor with a giggle","soft whispery narrator voice","booming festival-announcer baritone","gentle grandmotherly lilt","crisp scholar's diction","sleepy dreamer drawl","energetic market-caller spark"];
const PETS = ["a comet cat named Biscuit","a shy robot named Pip","a moon fox kit","a singing houseplant in a wheeled pot","a tiny dragonling who hoards buttons","a three-legged star dog","a jar of friendly fireflies","a mechanical songbird","a pocket-sized cloud that rains on gardens","no pet — feeds every stray on the street"];
const INVENTORY = ["festival tickets for two","a half-finished map of the quiet corner","spare lantern batteries","a recipe card in three languages","trading cards of local heroes","a lucky comet pebble","mending kit for costumes and friendships","a journal of citizen birthdays","seed packets for glow-fruit","a harmonica and strong opinions"];
const HOME_ROOMS = ["sunroom full of singing plants","tiny library with a reading nook","workshop corner smelling of cedar and star-dust","kitchen where the whole street gathers","observatory balcony with a brass telescope","guest nook always ready for travelers","music corner with three instruments","greenhouse bathroom, orchids everywhere"];
const HOME_DECOR = ["walls of citizen portraits painted by neighbors","shelf of quest trophies and festival ribbons","quilt made from every district's cloth","glowing star-map ceiling that tracks real constellations","door painted a new color every season","shrine of thank-you notes from helped citizens","aquarium of tiny nebula jellyfish","clock that chimes in harmonies"];
const REL_ROLES = ["best friend","friendly rival","mentor","apprentice","cousin","guildmate","neighbor and supper host","childhood friend","co-parent of a dragonling","grandparent storyteller","sibling","partner"];
const EMOTES = ["star-spin greeting","double thumbs-up with sparkle trail","happy hop","dramatic bow","companion high-five","lantern-wave","victory shimmy","thoughtful chin-stroke","sleepy yawn with moon puff","cheer with confetti stars"];
const WARDROBE_CONTEXTS = ["workday layers with tool loops","festival best with district colors","rain-ready cloak and bright boots","quiet-library soft knits","dock-day utility vest","celebration outfit saved for milestones","garden clothes with seed pockets","night-market glow-trim set"];
const RITUALS = ["waters the singing plants and hums the district greeting","checks the quest board before breakfast","leaves a lantern snack for early travelers","walks the companion grove loop","writes one kind note for a neighbor","polishes a keepsake and plans the day aloud"];
const KEEPSAKES = ["a ticket stub from their first festival","a mentor's measuring ribbon","a postcard never sent, kept for luck","a repaired toy from childhood","a seed from a neighboring planet","a group portrait with one face always laughing"];
const DREAMS = ["open a tiny school for first-time creators","map every quiet corner in the district","build a companion-friendly sky garden","publish a one-of-one story collection","host a festival where every citizen performs","restore the oldest landmark lantern"];
const FEARS = ["letting a friend down during festival week","forgetting the words to the greeting song","a storm closing the docks","being too shy to share a first attempt","losing the family recipe scroll"];
const VALUES = ["first attempts deserve applause","tools stay open to everyone","kindness is a craft","leave every district brighter","credit every creator by name","rest is part of the quest"];
const QUEST_HOOKS = ["a missing festival key turned up in the wrong district","the market bell rings at the wrong hour","a companion keeps delivering notes to the wrong door","the landmark lanterns spell a new word","a visiting merchant needs a local guide before dusk","the archive shelf rearranged itself overnight"];
const DIALOGUE_TOPICS = ["the planet's festival and how to join","their mini-quest and what it means to them","the best food stall in their district","a rumor about a neighboring mixed planet","how the planet's core app/tool changed their work","their family's story","a secret photo spot only locals know","what they dream of building next","the villain arc and who they root for","teaching you one local skill"];

export interface CitizenDeepDetail {
  appearance: { species: string; build: string; face: string; hair: string; eyes: string; skin: string; pattern: string; outfit: string; accessory: string; effect: string };
  voice: string;
  homeDetail: { address: string; rooms: string[]; decor: string; household: string };
  familyTree: { relation: string; name: string; note: string }[];
  relationships: { role: string; name: string; state: string }[];
  schedule: { phase: string; doing: string; where: string }[];
  profession: { title: string; level: number; titleRank: string; skills: { name: string; level: number }[]; teaches: string };
  inventory: string[]; pet: string;
  emotes: string[]; dialogueTopics: string[];
  reputation: { localStanding: string; knownFor: string };
  wardrobe: { context: string; outfit: string }[];
  homeLife: { morningRitual: string; eveningRitual: string; guestWelcome: string; keepsake: string };
  innerLife: { dream: string; fear: string; value: string; currentGoal: string; secretKindness: string };
  skillJourney: { learningNow: string; mentor: string; milestone: string; practiceDrill: string };
  questChapter: { title: string; hook: string; nextStep: string; diplomacyPath: string; reward: string };
}

const RANKS = ["Apprentice","Journeyman","Skilled","Expert","Master","Grandmaster","Living Legend"];
const PROF_SKILLS = ["crafting","storytelling","navigation","cooking","repair","gardening","music","teaching","trading","healing care","map-making","creature care","prompt craft","scene direction","rhythm","puzzle solving","diplomacy","app building","research","celebration hosting"];

export function citizenDeepDetail(planet: string, index: number, districts: string[] = []): CitizenDeepDetail {
  const c = citizenIdentity(planet, index, districts);
  const r = rng(`${planet}|citizen-deep|${index}`);
  const relName = () => `${pick(r, FIRST)} ${pick(r, ["Starwhistle","Moonberry","Galewind","Petalforge","Comettail","Lanternwick","Nebulane","Crystalpine","Dreamharbor","Tidewalker"])}`;
  const level = 1 + Math.floor(r() * 50);
  return {
    appearance: {
      species: pick(r, SPECIES), build: pick(r, BUILDS), face: pick(r, FACES),
      hair: pick(r, HAIR), eyes: pick(r, EYES), skin: pick(r, SKIN),
      pattern: pick(r, PATTERNS), outfit: pick(r, OUTFITS),
      accessory: pick(r, ACCESSORIES), effect: pick(r, EFFECTS),
    },
    voice: pick(r, VOICES),
    homeDetail: {
      address: `${1 + Math.floor(r() * 240)} ${pick(r, ["Lantern","Comet","Willow","Ember","Pearl","Orbit","Crystal","Harbor"])} ${pick(r, ["Lane","Steps","Row","Terrace","Court","Walk"])}, ${c.district}`,
      rooms: pickDistinct(r, HOME_ROOMS, 3),
      decor: pick(r, HOME_DECOR),
      household: c.family,
    },
    familyTree: pickDistinct(r, REL_ROLES, 3).map((role) => ({
      relation: role, name: relName(),
      note: pick(r, ["shares festival duties","argues lovingly about recipes","taught them their trade","owes them a favor from last season","sends postcards from neighboring planets","hosts them every rest-day"]),
    })),
    relationships: pickDistinct(r, REL_ROLES, 3).map((role) => ({
      role, name: relName(),
      state: pick(r, ["close — daily messages","warm — weekly suppers","friendly rivalry — build-offs","respectful distance","reconciling after a lantern-color feud","inseparable quest partners"]),
    })),
    schedule: [
      { phase: "Dawn", doing: pick(r, ["market run for fresh moonberries","garden rounds with the singing plants","dock patrol and ship greetings","slow breakfast and journaling"]), where: c.district },
      { phase: "Morning", doing: `works as ${c.job}`, where: pick(r, districts.length ? districts : [c.district]) },
      { phase: "Midday", doing: pick(r, ["plaza lunch with neighbors","tutoring apprentices","stall-hopping and story trades","companion walk"]), where: pick(r, districts.length ? districts : [c.district]) },
      { phase: "Afternoon", doing: pick(r, ["core app/tool studio time","quest board errands","workshop crafting","teaching a local skill circle"]), where: c.district },
      { phase: "Evening", doing: pick(r, ["festival rehearsal","supper hosting","story circle at the library steps","mini-game arcade with friends"]), where: pick(r, districts.length ? districts : [c.district]) },
      { phase: "Night", doing: pick(r, ["stargazing from the balcony","writing cliffhanger chapters","lantern-lit walk home","dream journal by moonlight"]), where: "home" },
    ],
    profession: {
      title: c.job, level, titleRank: RANKS[Math.min(RANKS.length - 1, Math.floor(level / 8))],
      skills: pickDistinct(r, PROF_SKILLS, 4).map((name) => ({ name, level: 1 + Math.floor(r() * 50) })),
      teaches: pick(r, PROF_SKILLS),
    },
    inventory: pickDistinct(r, INVENTORY, 3),
    pet: pick(r, PETS),
    emotes: pickDistinct(r, EMOTES, 3),
    dialogueTopics: pickDistinct(r, DIALOGUE_TOPICS, 4),
    reputation: {
      localStanding: pick(r, ["beloved neighbor","rising local hero","quietly essential","festival favorite","trusted mediator","legendary host"]),
      knownFor: pick(r, ["never letting a traveler eat alone","fixing anything with string and kindness","the best festival lanterns on the street","remembering every citizen's birthday","winning the kindness tournament twice","mapping the quiet corners for new arrivals"]),
    },
    wardrobe: pickDistinct(r, WARDROBE_CONTEXTS, 3).map((context) => ({ context, outfit: pick(r, OUTFITS) })),
    homeLife: {
      morningRitual: pick(r, RITUALS), eveningRitual: pick(r, RITUALS),
      guestWelcome: pick(r, ["shoes by the door, kettle on, map unrolled","a district song and a seat by the window","companion introductions first, questions second","a snack, a story, then the tour"]),
      keepsake: pick(r, KEEPSAKES),
    },
    innerLife: {
      dream: pick(r, DREAMS), fear: pick(r, FEARS), value: pick(r, VALUES),
      currentGoal: pick(r, ["finish a first publishable creation","earn the next profession rank","reconcile two feuding neighbors","teach ten newcomers one local skill","save stars for a ship-room upgrade"]),
      secretKindness: pick(r, [" anonymously repairs the plaza bench".trim(),"leaves glow-fruit at the clinic door","sweeps the portal steps before dawn","writes encouragement notes for first-time creators"]),
    },
    skillJourney: {
      learningNow: pick(r, PROF_SKILLS), mentor: relName(),
      milestone: pick(r, ["teach it back to a citizen","publish a small one-of-one result","complete a citizen-teacher learn quest","showcase at the district festival"]),
      practiceDrill: pick(r, ["15-minute first-attempt sprint","copy a local master, then remix it original","make three tiny versions and keep the bravest","ask two citizens for one kind critique each"]),
    },
    questChapter: {
      title: `Chapter: ${pick(r, ["The Lantern That Wandered","A Favor Before Festival","The Wrong Door Delivery","Echoes in the Archive","The Merchant's Last Map","Songs for the Quiet Corner"])}`,
      hook: pick(r, QUEST_HOOKS),
      nextStep: pick(r, ["ask three citizens what changed at dawn","follow the companion pawprints between districts","use the planet core to make a clue board","trade a story at the market for the missing detail"]),
      diplomacyPath: pick(r, ["listen first, then offer a shared festival shift","invite both sides to supper and map the misunderstanding","let the rival take the bow if the district wins","return the keepsake before asking any questions"]),
      reward: pick(r, ["friendship + journal chapter + district reputation","stars + a collectible postcard","a teachable skill lesson + companion treat","a photo spot unlock + festival ribbon"]),
    },
  };
}

/** Deep detail for a named featured character (seeded by name+planet). */
export function characterDeepDetail(name: string, planet: string, districts: string[] = []): CitizenDeepDetail {
  return citizenDeepDetail(`${planet}|featured:${name}`, planetHash(name) % 100000, districts);
}

/* ---------------- Planet deep detail ---------------- */

const LANDMARKS = ["the Singing Arch","Lanternfall Tower","the First Portal Stone","Mirror Lake of Echoes","the Clockwork Tree","Aurora Amphitheatre","the Whispering Library Steps","Comet Dock Spire","the Kindness Bell","Starfall Observatory","the Floating Market Bridge","Emberheart Forge"];
const BIOMES = ["crystal meadows","floating island chains","nebula coral reefs","glow-fruit orchards","brass tram canyons","singing pine forests","pearl-sand beaches","mushroom-cap villages","aurora tundra gardens","candy-crystal dunes","river of slow starlight","cloud-sea harbors"];
const CREATURES = ["comet cats","moon foxes","lantern moths","pocket dragons","singing houseplants","brass songbirds","nebula jellyfish","glow-fruit sprites","tram tortoises","aurora deer","crystal crabs","cloud sheep"];
const FLORA = ["glow-fruit vines","singing pines","lantern blossoms","mirror-leaf ferns","honey-crystal flowers","whisper reeds","starberry bushes","floating lotus pads"];
const SEASONS = ["Lantern Season — streets glow amber, night markets","Comet Season — visitors from neighboring planets, sky shows","Harvest Season — glow-fruit feasts, gratitude quests","Aurora Season — long twilights, story festivals","Rain Season — cozy indoor markets, repair quests","Bloom Season — parades, companion weddings of flowers"];
const LANGUAGES = ["local greeting: a shared song verse","street slang borrowed from ship crews","formal festival speech with rhyming couplets","sign-and-sparkle language taught to every child","market haggling in friendly riddles","whispered library dialect"];
const HISTORY_BEATS = ["founded by travelers who left a lantern lit for the next arrival","survived the Great Dimming by sharing one festival flame","first planet to adopt stray robots as citizens","built its portal plaza around a fallen comet","won the Kindness Tournament three seasons running","mapped its quiet corners and gifted the maps free","turned a villain's lair into a redemption bakery","hosted the first mixed-class journey: app to movie to game to TV"];
const ECONOMY = ["story-trade market — tales for goods, stars for services","maker cooperative — citizens share workshop time","festival economy — peak season hires every citizen","portal tolls paid in kindness quests, not coins","companion-care guild sets fair prices planet-wide","creator stalls: publish here, sell one-of-one on Starwire"];
const INSTITUTIONS = ["Storyteller Library","Maker Workshops Guild","Companion Care Clinic","Portal & Dock Authority","Festival Council","Skill Moon Academy","Quest Board Terrace Office","Redemption Bakery & Mediation House"];
const FACTIONS = ["Lantern Keepers","Comet Cartographers","Maker Cooperative","Companion Guardians","Festival Council","Quiet Corner Scouts","Redemption Circle","Starwire Reporters Guild"];
const COLLECTIBLES = ["district postcards","festival ribbons","citizen portrait cards","lantern color swatches","companion pawprint stamps","recipe scrolls","constellation sketches","mini-game champion badges"];
const PHOTO_SPOTS = ["aurora balcony at dusk","floating market bridge at golden hour","lantern lane during festival rain","observatory hill comet view","companion grove firefly hour","portal plaza arrival arch"];
const TRANSPORT = ["brass tram loop","hover gondolas","companion-drawn carts","portal hop pads","sky-boat docks","walking lantern lanes"];

const SKIES = ["aurora ribbons over a violet dusk","twin moons and slow comet traffic","golden cloud-sea with floating lanterns","nebula dawn that shifts teal to rose","star-rain sparkle after every shower"];
const SOUNDSCAPES = ["market chatter under distant festival drums","tram bells, companion calls, library hush","dock horns harmonizing with street musicians","rain on crystal roofs and bakery laughter","wind chimes tuned to the district greeting"];
const SCENTS = ["glow-fruit, cedar workshops, warm rain","sea salt, spiced tea, old paper","night blossoms and comet dust","fresh bread and lantern oil"];
const STEWARDSHIP = ["citizens rotate grove-care shifts; visitors can join a cleanup mini-quest","creature crossings slow trams at dusk; companions lead the parade","festival lights dim for moth migration week","market stalls compost glow-fruit rinds into garden soil"];
const ETIQUETTE = ["greet companions by name when introduced","ask before photographing a citizen's home","first attempts get applause, never mockery","leave quest-board notes signed and kind","tools and cores stay open — never gate help behind a quest"];
export interface PlanetDeepDetail {
  districtsDetail: { name: string; knownFor: string; landmark: string }[];
  landmarks: string[]; biomes: string[]; creatures: string[]; flora: string[];
  climate: { seasons: string[]; dayCycle: string };
  culture: { language: string; greeting: string; taboo: string };
  history: string[]; economy: string; institutions: string[]; factions: string[];
  festivalCalendar: { season: string; event: string }[];
  collectibles: string[]; photoSpots: string[]; transport: string[];
  arrival: string;
  sensory: { sky: string; soundscape: string; scent: string; groundFeel: string };
  ecologyWeb: { stewardship: string; migration: string; conservationQuest: string };
  districtRoutes: { from: string; to: string; via: string; minutes: number; highlight: string }[];
  dailyRhythm: { phase: string; scene: string }[];
  etiquette: string[];
  economyDetail: { exports: string; imports: string; jobsInDemand: string; marketDay: string };
  storyHooks: { title: string; objective: string; antagonist: string; diplomacy: string; miniGame: string }[];
  accessibility: { stepFree: string; quietZones: string; captions: string; restStops: string };
}

export function planetDeepDetail(name: string, districts: string[], genre = ""): PlanetDeepDetail {
  const r = rng(`${name}|planet-deep|${genre}`);
  const ds = districts.length ? districts : ["Arrival Portal Plaza","Market Row","Maker Workshops","Storyteller Square","Companion Grove"];
  return {
    districtsDetail: ds.map((d) => ({
      name: d,
      knownFor: pick(r, ["citizen homes and supper streets","market stalls and story trades","workshops and build-offs","quests, gossip and the board","companions, gardens and rest","festivals and performances","docks, ships and arrivals","books, lore and quiet corners"]),
      landmark: pick(r, LANDMARKS),
    })),
    landmarks: pickDistinct(r, LANDMARKS, 4),
    biomes: pickDistinct(r, BIOMES, 3),
    creatures: pickDistinct(r, CREATURES, 4),
    flora: pickDistinct(r, FLORA, 3),
    climate: {
      seasons: pickDistinct(r, SEASONS, 4),
      dayCycle: pick(r, ["26-hour day, twin twilights","long golden afternoons, aurora nights","short bright days, festival evenings","slow dawn, starlight drizzle at noon"]),
    },
    culture: {
      language: pick(r, LANGUAGES),
      greeting: pick(r, ["\"May your lantern stay lit, explorer.\"","\"First attempts are celebrated here.\"","\"Bring a story, leave with two.\"","\"The core is open, the kettle is on.\""]),
      taboo: pick(r, ["never gate a tool behind a quest","never mock a first attempt","never leave a traveler's lantern dark","never sell a copy of a one-of-one creation"]),
    },
    history: pickDistinct(r, HISTORY_BEATS, 3),
    economy: pick(r, ECONOMY),
    institutions: pickDistinct(r, INSTITUTIONS, 4),
    factions: pickDistinct(r, FACTIONS, 3),
    festivalCalendar: pickDistinct(r, SEASONS, 4).map((s) => ({
      season: s.split(" — ")[0],
      event: pick(r, ["Lantern Release Night","Comet Return Fair","First Song Festival","Kindness Tournament","Harvest of Stars","Mask & Moon Carnival","Great Story Swap","Companion Parade"]),
    })),
    collectibles: pickDistinct(r, COLLECTIBLES, 4),
    photoSpots: pickDistinct(r, PHOTO_SPOTS, 3),
    transport: pickDistinct(r, TRANSPORT, 3),
    arrival: pick(r, [
      "Your ship docks under aurora ribbons; a portal greeter citizen waves you toward the plaza lanterns.",
      "You step through the arrival arch as market chatter and festival drums roll across the districts.",
      "Companions crowd the dock railing to see the new explorer; the quest board keeper pins your name.",
      "Starlight drizzle, warm bakery air, and a citizen offering a map of the quiet corners — welcome home, traveler.",
    ]),
    sensory: { sky: pick(r, SKIES), soundscape: pick(r, SOUNDSCAPES), scent: pick(r, SCENTS),
      groundFeel: pick(r, ["springy moss lanes between crystal setts","warm boardwalks over slow starlight canals","soft festival turf and smooth tram stone","cool pearl-sand paths shaded by singing pines"]) },
    ecologyWeb: { stewardship: pick(r, STEWARDSHIP),
      migration: pick(r, ["lantern moths cross the market at dusk","cloud sheep drift between floating gardens","moon foxes den near the quiet corner in bloom season","nebula jellyfish rise in the harbor at night"]),
      conservationQuest: pick(r, ["restore three lantern blossom beds with citizen gardeners","guide companion crossings during tram rush","clean star-rain debris from the photo balcony","plant glow-fruit vines along the school lane"]) },
    districtRoutes: ds.slice(0, 4).map((d, i) => ({ from: d, to: ds[(i + 1) % ds.length],
      via: pick(r, TRANSPORT), minutes: 4 + Math.floor(r() * 18),
      highlight: pick(r, ["passes the kindness bell","best aurora view on the planet","citizen storytellers ride this leg","companion rest stop halfway","market snack stalls along the way"]) })),
    dailyRhythm: [
      { phase: "Dawn", scene: pick(r, ["bakers, dock crews and garden citizens open the planet","quest board refreshes; merchants chalk the day's stories"]) },
      { phase: "Midday", scene: pick(r, ["core studios and workshops hum; citizen teachers hold skill circles","market peak — trades, tastings and friendly rival build-offs"]) },
      { phase: "Dusk", scene: pick(r, ["lanterns light district by district; companions parade home","festival rehearsals and supper invitations everywhere"]) },
      { phase: "Night", scene: pick(r, ["story circles, stargazing balconies, quiet-zone lanterns dim","night market whispers and chapter-two quest hooks appear"]) },
    ],
    etiquette: pickDistinct(r, ETIQUETTE, 3),
    economyDetail: {
      exports: pick(r, ["one-of-one creations and festival recipes","citizen-taught skill lessons and maps","companion-care supplies and lantern craft","stories, songs and scene packages"]),
      imports: pick(r, ["ship parts and rare pigments","neighboring-planet seeds and spices","archive paper and instrument strings","trainee creators and visiting performers"]),
      jobsInDemand: pick(r, ["citizen teachers, dock guides, festival hosts","repair crafters, companion carers, map-makers","captioners, archivists, mini-game referees"]),
      marketDay: pick(r, ["every third dawn, plaza-wide","dusk before each festival","whenever the comet ferry docks","rest-day morning, story-trade first"]),
    },
    storyHooks: pickDistinct(r, ["The Bell at the Wrong Hour","A Map With One Street Missing","The Rival's Kindest Trick","Lanterns Over the Quiet Corner","The Merchant Who Forgot the Price","Archive of Unfinished Songs"], 3).map((title) => ({
      title,
      objective: pick(r, ["rescue","mystery","crafting","diplomacy","exploration","defense","teaching","festival prep"]),
      antagonist: pick(r, ["trickster","corrupted guardian","rival champion","shadow echo","greedy merchant","misunderstood creature"]),
      diplomacy: pick(r, ["supper-table mediation","trade a story for the truth","help the antagonist finish their own quest","public kindness tournament instead of a duel"]),
      miniGame: pick(r, ["hidden star hunt","rhythm ring","puzzle lock pattern","cargo sort","story choice","companion care","planet trivia"]),
    })),
    accessibility: {
      stepFree: pick(r, ["portal plaza, market and core studio step-free; tram lifts at every district","hover gondolas and ramped lantern lanes across all districts"]),
      quietZones: pick(r, ["library steps and companion grove keep low-sound hours","quiet corner map available free at arrival"]),
      captions: "quest dialogue, announcements and cutscenes captioned; citizen speech has text fallback",
      restStops: pick(r, ["shaded benches with water at every route midpoint","companion rest nooks beside each landmark"]),
    },
  };
}

/* ------------- Extra features + skill learning paths ------------- */

export interface ExtraFeature { name: string; blurb: string; href: string; kind: "app" | "tool"; creditNote: string }

const EXTRA_APP: ExtraFeature[] = [
  { name: "Comics & Story Panels", blurb: "Turn this planet's cast and quests into original comic pages.", href: "/comics", kind: "app", creditNote: "Creation costs credits on success" },
  { name: "Cartoon Episode Bay", blurb: "Animate short cartoon episodes in this world's art style.", href: "/cartoons", kind: "app", creditNote: "Video actions cost credits on success" },
  { name: "CGI Cutscene Stage", blurb: "Stage cinematic moments — arrivals, boss intros, festival finales.", href: "/cgi", kind: "app", creditNote: "Render actions cost credits on success" },
  { name: "Character & Companion Atelier", blurb: "Design citizens, companions and villains with brains and voices.", href: "/characters", kind: "app", creditNote: "Creation costs credits on success" },
  { name: "Learning Quest School", blurb: "Skill lessons and study quests taught by this planet's citizens.", href: "/learning", kind: "app", creditNote: "Lesson actions cost credits on success" },
  { name: "Social Story Maker", blurb: "Posts, trailers and announcements for creations born here.", href: "/social-maker", kind: "app", creditNote: "Maker actions cost credits on success" },
  { name: "App Builder Dock", blurb: "Build a real app or website inspired by this planet — Star of Creation starts here.", href: "/app-builder", kind: "app", creditNote: "Build actions cost credits on success" },
  { name: "Wallpaper & Poster Gallery", blurb: "Original wallpapers from this world's palette and landmarks.", href: "/wallpapers", kind: "app", creditNote: "Image actions cost credits on success" },
  { name: "Voice Performance Booth", blurb: "Direct citizen voices, narration and character lines.", href: "/voice", kind: "app", creditNote: "Voice actions cost credits on success" },
  { name: "Story & Novel Desk", blurb: "Chapters, lore books and episode scripts from this planet.", href: "/stories", kind: "app", creditNote: "Writing actions cost credits on success" },
  { name: "Games Arcade Port", blurb: "More playable games and variants orbiting this world.", href: "/games", kind: "app", creditNote: "Play actions cost credits on success" },
  { name: "Nebula Canvas Image Studio", blurb: "Generate and edit original art in this planet's palette — CPU tools plus free provider lanes.", href: "/images", kind: "app", creditNote: "Image actions cost credits on success" },
  { name: "Starframe Cinema", blurb: "Trailers, episodes and animated scenes from this world's cast and districts.", href: "/videos", kind: "app", creditNote: "Video actions cost credits on success" },
  { name: "Nebula Songforge", blurb: "Theme songs and festival tracks for this planet, lyrics separate from style.", href: "/music", kind: "app", creditNote: "Music actions cost credits on success" },
  { name: "Lunachapter Audiobooks", blurb: "Narrated chapter tales with this planet's citizens as the cast.", href: "/audiobooks", kind: "app", creditNote: "Audiobook actions cost credits on success" },
  { name: "Avatar & Companion Forge", blurb: "Design your explorer and companion to match this world's style families.", href: "/avatar-creator", kind: "app", creditNote: "Creation costs credits on success" },
  { name: "Ship AI Crew Bay", blurb: "Robot crew and hologram assistant stations for journeys from this planet.", href: "/ship-ai", kind: "app", creditNote: "Agent creation/tasks cost credits on success" },
  { name: "Oracle Lantern Search", blurb: "Search the internet and all 1,000,153 base planets from the search planet.", href: "/search-planet", kind: "app", creditNote: "Search costs credits on real sources" },
  { name: "Starwire Prime Broadcast", blurb: "Publish reports and one-of-one creations to the biggest planet's screens.", href: "/starwire", kind: "app", creditNote: "Publishing costs credits on success" },
  { name: "Marketplace Stall", blurb: "Publish one-of-one creations from this planet; findable on Starwire Prime.", href: "/marketplace", kind: "app", creditNote: "Listing costs credits on success" },
  { name: "Quest Design Studio", blurb: "Design main, side and citizen mini-quests with villains, diplomacy paths and rewards.", href: "/starquest", kind: "app", creditNote: "Quest creation costs credits on success" },
  { name: "Citizen Brain Atelier", blurb: "Shape citizen personalities, memories, voices and mini-quests for your own worlds.", href: "/haven", kind: "app", creditNote: "Creation costs credits on success" },
  { name: "Interactive Story Stage", blurb: "Branching choice-stories starring this planet's cast and districts.", href: "/stories", kind: "app", creditNote: "Story actions cost credits on success" },
  { name: "Live Presence Plaza", blurb: "Meet real explorers on this planet — opt-in presence, party and guild chat, block invisibility.", href: "/network", kind: "app", creditNote: "Presence/chat free safety-social; actions cost credits" },
];
const EXTRA_TOOL: ExtraFeature[] = [
  { name: "Planning & Routes Bench", blurb: "Itineraries across mixed neighboring planets, allowance-aware.", href: "/planning", kind: "tool", creditNote: "Planner generations cost credits on success" },
  { name: "Memory & Journal Vault", blurb: "Your citizens met, quests done, places changed — searchable.", href: "/my-memory", kind: "tool", creditNote: "Memory actions cost credits on success" },
  { name: "Projects Hangar", blurb: "Every creation started on this planet, organized and resumable.", href: "/projects", kind: "tool", creditNote: "Project actions cost credits on success" },
  { name: "Knowledge RAG Shelf", blurb: "Ask questions over your own published lore and documents.", href: "/rag", kind: "tool", creditNote: "Search actions cost credits on success" },
  { name: "Rewards & Stars Ledger", blurb: "Quest stars, achievements and reputation from this world.", href: "/rewards", kind: "tool", creditNote: "Viewing free; claim actions cost credits" },
  { name: "Discover Radar", blurb: "Mixed-planet discovery tuned to this world's skills and theme.", href: "/discover", kind: "tool", creditNote: "Discovery actions cost credits on success" },
  { name: "Business & Creator Desk", blurb: "Creator sales, commission and publishing health for your work.", href: "/business", kind: "tool", creditNote: "Desk actions cost credits on success" },
  { name: "Galaxy Workbench", blurb: "Writing, decks, charts, study cards and code — one bench for planet projects.", href: "/workbench", kind: "tool", creditNote: "Generations cost credits on success" },
  { name: "Wonder Tools Bench", blurb: "Calculators, converters and everyday real tools, CPU-powered.", href: "/real-tools", kind: "tool", creditNote: "Tool runs cost credits on success" },
  { name: "Media Editor Starcut", blurb: "Trim, caption and polish clips and images from this planet on CPU.", href: "/media-editor", kind: "tool", creditNote: "Edit renders cost credits on success" },
  { name: "Dreamweave Create Router", blurb: "Describe a dream; chain studios, tools, citizens and quests to build it.", href: "/create", kind: "tool", creditNote: "Chain actions cost credits on success" },
  { name: "Home Galaxy Builder", blurb: "Your invite-only galaxy: 15 capacity, host 3, each friend 2.", href: "/my-galaxy", kind: "tool", creditNote: "Planet creation costs credits on success" },
  { name: "Rig & Avatar Lab", blurb: "Pose, rig and animate avatars for scenes on this planet.", href: "/rig-builder", kind: "tool", creditNote: "Lab actions cost credits on success" },
  { name: "Deep Research Desk", blurb: "Cited multi-source research reports about anything this planet claims.", href: "/search", kind: "tool", creditNote: "Research costs credits on real sources" },
  { name: "Media Restoration Bench", blurb: "Clean, restore and upscale images and clips from this world on CPU.", href: "/media-editor", kind: "tool", creditNote: "Restore renders cost credits on success" },
  { name: "Localization Pack Maker", blurb: "Translate creations and planet guides into many languages with tone kept.", href: "/makers", kind: "tool", creditNote: "Maker actions cost credits on success" },
  { name: "Safety & Trust Console", blurb: "Moderation, report and block tools that keep this planet kind — safety actions free.", href: "/real-tools", kind: "tool", creditNote: "Report/block/safety free; tool runs cost credits" },
];

export function extraFeatures(name: string, cls: PlanetClass): ExtraFeature[] {
  const r = rng(`${name}|extra-features|${cls}`);
  return [...pickDistinct(r, EXTRA_APP, 4), ...pickDistinct(r, EXTRA_TOOL, 3)];
}

const SUBSKILL_TEMPLATES: Record<string, string[]> = {
  image: ["composition & framing","style consistency","character sheets","poster layout","color storytelling"],
  design: ["brand systems","typography pairing","layout grids","palette harmony","template design"],
  video: ["shot direction","pacing & cuts","caption timing","trailer structure","sound design"],
  "3d": ["model posing","scene lighting","prop design","turntable renders"],
  games: ["level layout","quest design","mini-game tuning","reward balance","boss patterns"],
  voice_audio: ["voice direction","mixing & mastering","lyric writing","sound effects","episode structure"],
  writing: ["story arcs","dialogue voice","worldbuilding","editing passes","cliffhangers"],
  business: ["audience research","offer design","launch planning","analytics reading","community care"],
  chat_llm: ["prompt design","agent roles","memory design","tool chaining","safety checks"],
  coding: ["app structure","debugging","data modeling","deployment","testing"],
  data_ml: ["data cleaning","chart choice","pattern spotting","source trails","model limits"],
  learning: ["study plans","flashcard design","teach-back","practice quests"],
  utility: ["format fluency","batch workflows","accessibility checks","privacy hygiene"],
  companions: ["personality design","care routines","memory & trust","voice matching"],
  life: ["habit design","planning systems","family coordination","reflection journaling"],
};

export interface SkillPath { skill: SkillDef; subSkills: string[]; levels: string[]; learnQuest: string; practiceDrill: string; portfolioArtifact: string; qualityCheck: string }

export function skillPaths(name: string, skills: SkillDef[]): SkillPath[] {
  const r = rng(`${name}|skill-paths`);
  return skills.map((skill) => ({ // v26: every skill moon gets a learning path (was capped at 6 of up to 8)
    skill,
    subSkills: pickDistinct(r, SUBSKILL_TEMPLATES[skill.group] ?? SUBSKILL_TEMPLATES.utility, 3),
    levels: ["Spark (first result)", "Maker (repeatable craft)", "Guide (teach a citizen)", "Master (publish one-of-one)"],
    learnQuest: `Learn ${skill.label} with a citizen teacher on ${name}: make a first small result with the core, teach it back, then publish — credits shown before each action, owner free.`,
    practiceDrill: pick(r, ["three tiny versions, keep the bravest","15-minute first-attempt sprint with a citizen buddy","remix a local example into something original","teach-back circle: explain it to two citizens"]),
    portfolioArtifact: pick(r, ["a one-of-one publishable piece for Starwire","a district festival showcase entry","a teachable mini-lesson for newcomers","a home-galaxy planet feature built with it"]),
    qualityCheck: pick(r, ["originality + credit check before publishing","accessibility pass: captions, contrast, readable labels","citizen critique: one strength, one next step","safety pass: no impersonation, no copied designs"]),
  }));
}

/* Uniqueness fingerprints (Dec 23, 2026 6:47 PM EST — James: "make
 * each planet different each character different than the last and
 * each citizen different than the last"). Short stable fingerprint
 * from the full identity combination; audits prove fingerprint
 * uniqueness across sampled planets/citizens and consecutive-entry
 * diversity (no same job+personality+quest-kind back-to-back in
 * citizen directory order is measured and reported honestly). */
export function fingerprint(parts: (string | number)[]): string {
  // v26: two independent 32-bit hashes -> 12 base36 chars. A single
  // 32-bit hash expects ~5 birthday collisions across 1,000,153
  // planets; the dual hash makes collisions negligible at universe
  // scale while staying short enough to show on a planet card.
  const joined = parts.join("|");
  const h1 = planetHash(joined);
  const h2 = planetHash(`v26|${joined.split("").reverse().join("")}`);
  const a = h1.toString(36).toUpperCase().padStart(6, "0").slice(-6);
  const b = h2.toString(36).toUpperCase().padStart(6, "0").slice(-6);
  return `${a}-${b}`;
}
export function citizenFingerprint(planet: string, index: number, districts: string[] = []): string {
  const c = citizenIdentity(planet, index, districts);
  const d = citizenDeepDetail(planet, index, districts);
  return fingerprint([planet, index, c.name, c.job, c.personality, c.district,
    d.appearance.species, d.appearance.hair, d.appearance.outfit, d.appearance.effect,
    d.homeDetail.address, d.pet, d.voice]);
}
export function planetFingerprint(name: string, cls: PlanetClass, genre: string, districts: string[]): string {
  const d = planetDeepDetail(name, districts, genre);
  return fingerprint([name, cls, genre, d.landmarks.join(","), d.biomes.join(","),
    d.economy, d.culture.greeting, d.arrival]);
}

/** Detail-wave audit helper: variant pool sizes for coverage reports. */
export function detailVariantCounts() {
  return {
    extraAppFeatures: EXTRA_APP.length, extraToolFeatures: EXTRA_TOOL.length,
    landmarks: LANDMARKS.length, biomes: BIOMES.length, creatures: CREATURES.length,
    species: SPECIES.length, outfits: OUTFITS.length, dialogueTopics: DIALOGUE_TOPICS.length,
  };
}
