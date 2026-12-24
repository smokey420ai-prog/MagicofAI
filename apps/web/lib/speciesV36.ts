/* Species + Planet-Fit Characters (v36, Dec 24, 2026 — James:
 * "add monsters, aliens, vampires and all types of stuff like
 * fantasy stuff and sci-fi stuff... make the characters more like
 * their planets not just humans. But mixed breeds and stuff too.
 * and make them look really detailed and cool looking on each
 * character and citizen").
 *
 * Original coined species families transformed from broad folklore
 * / genre archetypes — no copied franchise species, characters,
 * looks, names or trade dress. Every planet resolves a seeded
 * species mix from its genre/biome/class so fantasy, sci-fi,
 * horror, cartoon and alien worlds are majority non-human or
 * mixed-ancestry; humans appear where they fit. Deterministic,
 * CPU-only, no per-planet assets. Ambient species life is free;
 * talking/quests/creating/customizing cost credits shown first,
 * success-only, owner James always 0. Generated seeded detail +
 * handcrafted flagships; LOD honest. */

import { citizenArchetype, type CharacterArchetype } from "@/lib/characterResearchV36";

export type Realm = "fantasy" | "scifi" | "horror" | "cartoon" | "cosmic"
  | "underwater" | "sky" | "desert" | "ice" | "jungle" | "crystal"
  | "mecha" | "spirit" | "plant" | "insectoid" | "reptilian" | "avian"
  | "mammalian" | "aquatic" | "elemental" | "shadow" | "light" | "town";
export type BodyPlan = "biped" | "quadruped" | "serpentine" | "floating" | "mech" | "blob";
export type Scare = "friendly" | "mild" | "scary";

export interface SpeciesFamily {
  id: string;
  name: string;          // original coined name
  kind: string;          // plain descriptor (vampire-kind, alien, …)
  realms: Realm[];
  body: BodyPlan;
  scare: Scare;
  features: string[];    // anatomy feature keys for portrait render
  skin: string;          // covering word: scales, fur, crystal…
  gait: string;
  voice: string;
  culture: string;
  greeting: string;
  ability: string;
  hue: number;           // signature palette hue
  icon: string;
}

/* feature keys: horns antlers ears-long ears-pointy ears-round wings
 * wings-bat tail tail-fin fins antennae third-eye fangs beak snout
 * mane feathers scales fur crystal robot ghost mushroom slime halo
 * claws hooves gills crest spikes shell glow-eyes */
export const SPECIES: SpeciesFamily[] = [
  { id: "human", name: "Terran Human", kind: "human", realms: ["town", "scifi", "fantasy"], body: "biped", scare: "friendly", features: ["ears-round"], skin: "warm skin tones of every shade", gait: "walks and runs upright", voice: "clear and varied", culture: "towns, guilds and starship crews", greeting: "“Well met, traveler!”", ability: "adaptable maker — learns any tool fast", hue: 28, icon: "🧑" },
  { id: "velkarin", name: "Velkarin Nightfolk", kind: "vampire-kind (original, family-safe)", realms: ["horror", "shadow", "fantasy"], body: "biped", scare: "mild", features: ["ears-pointy", "fangs", "wings-bat", "glow-eyes"], skin: "moon-pale skin with silver vein-light patterns", gait: "glides, then walks with ballroom grace", voice: "velvet-soft with a smile in it", culture: "candlelit manor libraries, moon-tea salons, strict guest-kindness law — they sip starfruit moon-tea, never anything spooky", greeting: "“Good evening — tea under the moon?”", ability: "night-sight and shadow-step short hops", hue: 268, icon: "🦇" },
  { id: "luparion", name: "Luparion Moonhowlers", kind: "were-creature kind (original)", realms: ["horror", "jungle", "mammalian"], body: "biped", scare: "mild", features: ["ears-pointy", "snout", "fur", "tail", "claws", "fangs"], skin: "thick silver-tipped fur", gait: "lope-walks, sprints on all fours when joyful", voice: "warm growl that turns into laughter", culture: "pack villages, howl-choirs at moonrise, fiercely loyal families", greeting: "“Awoo — I mean, hello, friend!”", ability: "scent-tracking and moonlight stamina", hue: 220, icon: "🐺" },
  { id: "drakhari", name: "Drakhari Emberkin", kind: "dragonkin (original)", realms: ["fantasy", "elemental", "sky"], body: "biped", scare: "friendly", features: ["horns", "wings", "tail", "scales", "crest"], skin: "ember-glinting scales in jewel tones", gait: "strides, wings half-spread for balance", voice: "deep and musical, like a friendly drum", culture: "hoard-libraries of stories (they collect tales, not gold), sky-race festivals", greeting: "“May your story shine bright!”", ability: "warm breath for campfires and lanterns, short gliding flights", hue: 14, icon: "🐉" },
  { id: "sylvaris", name: "Sylvaris Star-Elves", kind: "elf-kind (original variant)", realms: ["fantasy", "jungle", "light"], body: "biped", scare: "friendly", features: ["ears-long", "glow-eyes"], skin: "luminous skin with leaf-light freckles", gait: "silent, flowing steps", voice: "bright and melodic", culture: "canopy cities, song-archives, thousand-year gardens", greeting: "“Leaf and starlight guide you.”", ability: "plant-whispering and perfect aim with light-arrows", hue: 130, icon: "🧝" },
  { id: "faelune", name: "Faelune Spritefolk", kind: "fae sprite kind (original)", realms: ["fantasy", "cartoon", "light", "plant"], body: "floating", scare: "friendly", features: ["wings", "antennae", "ears-pointy", "halo"], skin: "petal-soft skin dusted with glow pollen", gait: "flutters and hovers, leaving sparkle trails", voice: "tiny bells and giggles", culture: "mushroom-ring markets, riddle contests, kindness debts repaid in cake", greeting: "“Tee-hee! A riddle for a hello?”", ability: "glamour sparkles and flower-blooming touch", hue: 320, icon: "🧚" },
  { id: "brammok", name: "Brammok Deepdelvers", kind: "dwarf-kind (original variant)", realms: ["fantasy", "crystal", "desert"], body: "biped", scare: "friendly", features: ["mane", "ears-round"], skin: "stone-warm skin, gem-braided beards and manes", gait: "sturdy marching stride", voice: "booming and jolly", culture: "mountain forge-cities, clan songs, oath-keeping craftsfolk", greeting: "“Stone and hearth welcome ye!”", ability: "gem-sense and master smithing", hue: 36, icon: "⛏️" },
  { id: "tinkletop", name: "Tinkletop Geargnomes", kind: "gnome inventor kind (original)", realms: ["fantasy", "mecha", "cartoon"], body: "biped", scare: "friendly", features: ["ears-pointy", "antennae"], skin: "rosy skin, soot-smudged cheeks", gait: "bustling scurry with tool-belt jingles", voice: "fast, bright and excitable", culture: "clockwork burrows, invention fairs, friendly prank wars", greeting: "“Mind the springs! Hello hello!”", ability: "gadget-building and lock-whispering", hue: 48, icon: "⚙️" },
  { id: "ghorath", name: "Ghorath Stoneborn", kind: "orc-kind (original variant)", realms: ["fantasy", "desert", "jungle"], body: "biped", scare: "friendly", features: ["fangs", "ears-pointy", "crest"], skin: "moss-green to slate skin with clan paint patterns", gait: "powerful, grounded stride", voice: "deep, warm and direct", culture: "honor-halls, drum circles, champion gardeners and poets — strength in service of home", greeting: "“Strong roots, friend. Sit, eat.”", ability: "earth-shaping strength and drum-heart morale", hue: 96, icon: "🪓" },
  { id: "gribble", name: "Gribble Market Goblins", kind: "goblin-kind (original variant)", realms: ["fantasy", "cartoon", "town"], body: "biped", scare: "friendly", features: ["ears-long", "fangs", "claws"], skin: "green-gold skin, huge expressive ears", gait: "sneaky tip-toe that becomes a happy bounce", voice: "squeaky, clever, always haggling", culture: "night markets, treasure-swap stalls, legendary bargain festivals", greeting: "“Shiny hello! Trade you a secret?”", ability: "bargain-sense and tunnel shortcuts", hue: 84, icon: "🛍️" },
  { id: "mossback", name: "Mossback Bridgekeepers", kind: "troll-kind (original variant)", realms: ["fantasy", "jungle", "plant"], body: "biped", scare: "friendly", features: ["horns", "fur", "tail", "claws"], skin: "bark-rough skin with living moss and tiny flowers", gait: "slow, gentle, earth-shaking steps", voice: "rumbling and kind", culture: "bridge-keeper families who charge one riddle or one song as toll", greeting: "“Mind the moss. Riddle or song?”", ability: "stone-lifting and plant-growing patience", hue: 110, icon: "🌉" },
  { id: "umbragon", name: "Umbragon Shadewings", kind: "shadow dragon kind (original)", realms: ["horror", "shadow", "sky"], body: "quadruped", scare: "scary", features: ["wings-bat", "horns", "tail", "scales", "glow-eyes", "spikes"], skin: "midnight scales that drink lantern light", gait: "stalks, then launches into silent flight", voice: "echoing whisper from two directions at once", culture: "ruin-roost guardians of forgotten doors; scary to behold, bound by ancient courtesy to polite guests", greeting: "“Little light… state your errand.”", ability: "shadow-cloak and fear-aura (opt-in scary mode)", hue: 258, icon: "🌑" },
  { id: "zorvani", name: "Zorvani Starfarers", kind: "alien (original)", realms: ["scifi", "cosmic"], body: "biped", scare: "friendly", features: ["antennae", "third-eye", "glow-eyes"], skin: "pearl-violet skin with constellation freckles", gait: "graceful low-gravity bounce", voice: "harmonic, two tones at once", culture: "generation-ship scholars, star-chart tapestries, first-contact etiquette masters", greeting: "“Greetings across the bright dark.”", ability: "telepathic picture-talk and star-navigation", hue: 282, icon: "👽" },
  { id: "ktharr", name: "K'Tharr Hivekind", kind: "insectoid alien (original)", realms: ["scifi", "insectoid", "jungle"], body: "biped", scare: "mild", features: ["antennae", "wings", "shell", "claws", "third-eye"], skin: "iridescent chitin plates in beetle jewel tones", gait: "precise six-beat scuttle-walk", voice: "clicking chorus, translated by a throat-chime", culture: "hive-cities of individual artists — every K'Tharr chooses their own name-song", greeting: "“Click-chime! Our hive welcomes you.”", ability: "pheromone messaging and silk-weaving", hue: 160, icon: "🪲" },
  { id: "saurivane", name: "Saurivane Dune Riders", kind: "reptilian alien (original)", realms: ["scifi", "reptilian", "desert"], body: "biped", scare: "friendly", features: ["tail", "scales", "crest", "claws"], skin: "sun-baked scales with painted clan stripes", gait: "swaying stride, tail balancing", voice: "dry, amused drawl", culture: "caravan clans, solar-sail races, water-sharing law", greeting: "“Shade and water to you, rider.”", ability: "heat-sight and dune-surfing", hue: 42, icon: "🦎" },
  { id: "aquilon", name: "Aquilon Deep Singers", kind: "aquatic alien (original)", realms: ["underwater", "aquatic", "scifi"], body: "serpentine", scare: "friendly", features: ["fins", "tail-fin", "gills", "glow-eyes", "crest"], skin: "bioluminescent blue skin with light-pattern language", gait: "swims in spirals; hover-chairs on land", voice: "whale-song harmonics", culture: "coral-spire cities, song-history kept in living reefs", greeting: "“♪ The current brought you kindly. ♪”", ability: "sonar mapping and water-shaping", hue: 196, icon: "🐙" },
  { id: "meralune", name: "Meralune Tidefolk", kind: "mermaid-kind (original, family-safe)", realms: ["underwater", "aquatic", "fantasy"], body: "serpentine", scare: "friendly", features: ["tail-fin", "fins", "gills", "ears-pointy"], skin: "pearl skin, scale tails in sunset gradients", gait: "graceful swimming; tide-pool scooters ashore", voice: "singing speech, harmonies on greetings", culture: "lagoon kingdoms, pearl markets, storm-warning choirs who guide ships safe", greeting: "“Bright tide, bright friend!”", ability: "storm-sense and healing tide-songs", hue: 174, icon: "🧜" },
  { id: "centauris", name: "Centauris Starherders", kind: "centaur-kind (original)", realms: ["fantasy", "sky", "town"], body: "quadruped", scare: "friendly", features: ["ears-pointy", "tail", "hooves", "mane"], skin: "sun-tanned skin, horse-body coats in dappled patterns", gait: "trots and gallops; bows with front legs", voice: "resonant and cheerful", culture: "sky-prairie herder clans, archery games, comet-watching nights", greeting: "“Hooves and heart welcome you!”", ability: "star-archery and trail-finding", hue: 30, icon: "🏹" },
  { id: "faunwick", name: "Faunwick Panpipers", kind: "faun-kind (original)", realms: ["fantasy", "jungle", "cartoon"], body: "biped", scare: "friendly", features: ["horns", "ears-pointy", "hooves", "tail", "fur"], skin: "warm skin, furry goat-legs, curly horn crowns", gait: "prancing skip, dances instead of walking", voice: "laughing, musical, never serious for long", culture: "grove festivals, pipe-music everywhere, nap-under-trees philosophy", greeting: "“Dance first, introductions after!”", ability: "mood-music and vine-growing tunes", hue: 74, icon: "🎶" },
  { id: "minothane", name: "Minothane Labyrinth Wardens", kind: "minotaur-kind (original)", realms: ["fantasy", "desert", "horror"], body: "biped", scare: "mild", features: ["horns", "snout", "fur", "hooves", "tail"], skin: "bronze fur, great curved horns polished with ribbons", gait: "measured, maze-sure steps", voice: "low rumble, surprisingly gentle", culture: "labyrinth librarians — their mazes are archives; thread-guides for lost guests", greeting: "“Lost? Take my thread. This way.”", ability: "perfect maze-memory and door-warding", hue: 24, icon: "🧵" },
  { id: "phoenixara", name: "Phoenixara Emberwings", kind: "phoenix companion kind (original)", realms: ["fantasy", "elemental", "sky", "avian"], body: "floating", scare: "friendly", features: ["wings", "feathers", "crest", "tail", "glow-eyes"], skin: "living flame-feathers, gold to crimson", gait: "soaring flight, ember trails (harmless sparkles)", voice: "chiming cries translated by heart-warmth", culture: "rebirth festivals, ash-garden keepers, hope-bringers after hard winters", greeting: "“♪ Warmth returns, friend. ♪”", ability: "healing warmth and dawn-light", hue: 18, icon: "🔥" },
  { id: "gryphane", name: "Gryphane Skyguard", kind: "gryphon kind (original)", realms: ["fantasy", "sky", "avian", "mammalian"], body: "quadruped", scare: "friendly", features: ["wings", "beak", "feathers", "fur", "tail", "claws", "ears-pointy"], skin: "eagle-feather forequarters, lion-fur hindquarters", gait: "proud strut, then thunderous takeoff", voice: "screech-laugh and purr in one breath", culture: "sky-guard eyries, oath-bound couriers, riddle-loving sentries", greeting: "“Sky clear? Then welcome, ground-friend.”", ability: "storm-flight and truth-screech (lies itch their feathers)", hue: 44, icon: "🦅" },
  { id: "glooper", name: "Glooper Slimefolk", kind: "slime kind (original)", realms: ["cartoon", "fantasy", "aquatic"], body: "blob", scare: "friendly", features: ["slime", "antennae", "glow-eyes"], skin: "translucent jelly in candy colors, things they've eaten float inside (mostly snacks)", gait: "boing-bounce rolling", voice: "bubbly, words pop like soda", culture: "jelly villages, bounce-ball leagues, hugging as a greeting and a sport", greeting: "“Boing! Hi hi hi!”", ability: "squeeze-through-anywhere and snack storage", hue: 150, icon: "🫧" },
  { id: "sporeling", name: "Sporeling Mushroom Folk", kind: "mushroom folk (original)", realms: ["plant", "jungle", "fantasy", "cartoon"], body: "biped", scare: "friendly", features: ["mushroom", "glow-eyes"], skin: "soft cream skin, glowing spotted caps", gait: "waddling toddle, spore-puffs when startled", voice: "sleepy, wise, smells faintly of rain", culture: "mycelium message networks, tea ceremonies, compost philosophy", greeting: "“Grow well, traveler. Tea?”", ability: "spore-messages and soil-healing", hue: 8, icon: "🍄" },
  { id: "crystallon", name: "Crystallon Prismfolk", kind: "crystal being (original)", realms: ["crystal", "elemental", "scifi"], body: "biped", scare: "friendly", features: ["crystal", "spikes", "glow-eyes", "halo"], skin: "faceted living crystal, rainbow refractions", gait: "chiming glide-steps", voice: "resonant bell tones", culture: "prism cathedrals, light-music concerts, memory stored in crystal songs", greeting: "“♪ Light through you, friend. ♪”", ability: "light-bending and crystal-growing", hue: 200, icon: "💎" },
  { id: "starwoven", name: "Starwoven Celestials", kind: "star being (original)", realms: ["cosmic", "light", "spirit"], body: "floating", scare: "friendly", features: ["halo", "glow-eyes", "wings"], skin: "nebula skin with living constellations", gait: "drifts like slow comet-light", voice: "distant choir, close and kind", culture: "orbit temples, comet-mail carriers, keepers of the Three Hidden Moons rumors", greeting: "“We saw your light coming. Welcome.”", ability: "gravity-gentle levitation and starlight healing", hue: 252, icon: "🌟" },
  { id: "voidling", name: "Voidling Shadehush", kind: "void/shadow folk (original)", realms: ["shadow", "horror", "cosmic"], body: "floating", scare: "mild", features: ["ghost", "glow-eyes", "horns"], skin: "smoke-dark form, two kind lantern eyes", gait: "drifts through shadow, never through people", voice: "soft echo, like a library at night", culture: "dark-place cartographers who map safe paths through scary dark for children and travelers", greeting: "“Shh… safe path this way.”", ability: "shadow-path guiding and nightmare-eating (they snack on bad dreams)", hue: 240, icon: "👁️" },
  { id: "spectrelle", name: "Spectrelle Lantern Ghosts", kind: "ghost/spirit kind (original)", realms: ["spirit", "horror", "fantasy"], body: "floating", scare: "mild", features: ["ghost", "halo", "glow-eyes"], skin: "translucent moonlit form, warm lantern heart", gait: "floats, bobs when laughing", voice: "echoing giggle, friendly haunting only", culture: "haunted-house hosts who redecorate for guests; unfinished business is usually a party they missed", greeting: "“Boo! …Sorry. Tea? I haunt kindly.”", ability: "phase-through-doors and memory-lantern light", hue: 190, icon: "👻" },
  { id: "mechanox", name: "Mechanox Robot Citizens", kind: "robot/android kind (original)", realms: ["mecha", "scifi", "town"], body: "mech", scare: "friendly", features: ["robot", "antennae", "glow-eyes"], skin: "brushed alloy and enamel panels, face-screen expressions", gait: "smooth servo stride, happy beep-steps", voice: "synth-warm, emotion chimes", culture: "citizen robots with jobs, families, art shows and union picnics", greeting: "“Beep-boop — I mean, hello, friend!”", ability: "perfect recall and tool-arm versatility", hue: 210, icon: "🤖" },
  { id: "cyberlyn", name: "Cyberlyn Augmented", kind: "cyborg kind (original)", realms: ["mecha", "scifi", "town"], body: "biped", scare: "friendly", features: ["robot", "third-eye", "glow-eyes"], skin: "skin woven with light-circuit tattoos and sleek chrome limbs", gait: "athletic, spring-assisted leaps", voice: "human-warm with a digital harmony", culture: "augment ateliers, accessibility tech for every species, neon street festivals", greeting: "“Upgraded and glad to see you!”", ability: "interface-touch and enhanced senses", hue: 186, icon: "🦾" },
  { id: "kaijune", name: "Kaijune Gentle Giants", kind: "kaiju friend kind (original)", realms: ["cosmic", "aquatic", "cartoon"], body: "quadruped", scare: "friendly", features: ["spikes", "scales", "tail", "crest", "glow-eyes"], skin: "island-scale hide with gardens growing on their backs", gait: "slow thunder-steps, cities wave as they pass", voice: "deep whale-rumble, felt in the chest", culture: "living islands, ferry-friends, disaster-rescue heroes who hold back floods", greeting: "“Rrrrmm… (that means welcome).”", ability: "flood-holding strength and back-garden ecosystems", hue: 168, icon: "🦕" },
  { id: "frostmane", name: "Frostmane Icefolk", kind: "ice elemental kind (original)", realms: ["ice", "elemental", "fantasy"], body: "biped", scare: "friendly", features: ["crystal", "mane", "horns", "glow-eyes"], skin: "frost-patterned skin, ice-crystal manes", gait: "skating glide on frozen ground", voice: "crisp and sparkling", culture: "aurora festivals, ice-sculpture cities, hot-cocoa diplomacy", greeting: "“Warm hearts, cold noses — welcome!”", ability: "ice-shaping and aurora-calling", hue: 202, icon: "❄️" },
  { id: "dunewhisper", name: "Dunewhisper Sandfolk", kind: "desert spirit kind (original)", realms: ["desert", "elemental", "spirit"], body: "floating", scare: "friendly", features: ["ghost", "crest", "glow-eyes"], skin: "flowing sand form with mirage shimmer", gait: "drifts with the wind, reforms at oases", voice: "whispering dunes", culture: "oasis guides, mirage-map makers, keepers of desert water law", greeting: "“The wind carried you kindly. Drink.”", ability: "mirage-weaving and water-finding", hue: 40, icon: "🏜️" },
  { id: "thornbriar", name: "Thornbriar Plantfolk", kind: "plant folk (original)", realms: ["plant", "jungle", "fantasy"], body: "biped", scare: "friendly", features: ["mane", "antennae", "claws"], skin: "bark-and-vine skin, flower hair that blooms with mood", gait: "root-stepping stroll, leaves rustling", voice: "rustling leaves and birdsong", culture: "grove councils, seed libraries, festival of first sprouts", greeting: "“Sun on your leaves, friend.”", ability: "vine-growing and pollen-healing", hue: 122, icon: "🌿" },
  { id: "mothlume", name: "Mothlume Lanternwings", kind: "moth folk (original)", realms: ["insectoid", "shadow", "cartoon", "avian"], body: "biped", scare: "friendly", features: ["wings", "antennae", "fur", "glow-eyes"], skin: "velvet fur, great patterned wings like stained glass", gait: "flutter-hops toward friendly light", voice: "soft and dreamy", culture: "lantern festivals, night-market weavers, moon-phase calendars", greeting: "“Your light is kind. May I orbit?”", ability: "glow-dust trails and night navigation", hue: 46, icon: "🦋" },
  { id: "owlaris", name: "Owlaris Night Scholars", kind: "avian owl folk (original)", realms: ["avian", "fantasy", "shadow"], body: "biped", scare: "friendly", features: ["feathers", "wings", "beak", "ears-pointy"], skin: "layered feather cloaks in library browns and golds", gait: "hopping strut, silent flight", voice: "precise, amused, hoots when pleased", culture: "tree-library universities, debate perches, midnight graduation flights", greeting: "“Hoo goes there? Ah — a reader. Welcome.”", ability: "silent flight and total-recall reading", hue: 34, icon: "🦉" },
  { id: "foxember", name: "Foxember Tricksterfolk", kind: "fox folk (original)", realms: ["mammalian", "fantasy", "cartoon"], body: "biped", scare: "friendly", features: ["ears-pointy", "tail", "fur", "snout"], skin: "ember-orange fur, cream tails with spark tips", gait: "darting, playful zigzags", voice: "sly grin in every word", culture: "story-trading dens, harmless prank guilds with strict kindness rules", greeting: "“No tricks today. Probably. Hello!”", ability: "illusion sparks and escape artistry", hue: 22, icon: "🦊" },
  { id: "bearmount", name: "Bearmount Hearthfolk", kind: "bear folk (original)", realms: ["mammalian", "ice", "jungle"], body: "biped", scare: "friendly", features: ["ears-round", "fur", "claws", "snout"], skin: "deep mountain fur, honey-gold chest markings", gait: "rolling, unhurried amble", voice: "warm rumble, excellent storyteller", culture: "hearth lodges, honey festivals, winter-sleep storytelling marathons", greeting: "“Come in, come in. Soup's on.”", ability: "earth-strength hugs and winter-sense", hue: 28, icon: "🐻" },
  { id: "wizardkind", name: "Runebound Wizardfolk", kind: "wizard/witch kind (original)", realms: ["fantasy", "cosmic", "town"], body: "biped", scare: "friendly", features: ["halo", "glow-eyes"], skin: "any ancestry, with rune-light freckles that spell moods", gait: "cloak-swirling stride, occasional levitation", voice: "theatrical, then suddenly very practical", culture: "spellbook libraries, potion safety boards, apprentice mentorships", greeting: "“Ah, a visitor! Mind the floating teapot.”", ability: "spellcraft and potion-brewing (safety-checked)", hue: 266, icon: "🧙" },
  { id: "knightvale", name: "Knightvale Oathbound", kind: "knight kind (original)", realms: ["fantasy", "town", "light"], body: "biped", scare: "friendly", features: ["crest", "halo"], skin: "any ancestry under enamel-bright armor with living heraldry", gait: "clanking parade march", voice: "formal until they laugh, then not at all", culture: "oath-orders who guard roads, festivals and lost children; duels are chess and bake-offs", greeting: "“By my oath, you are safe here.”", ability: "shield-aura and road-warding", hue: 222, icon: "🛡️" },
  { id: "seasalt", name: "Seasalt Sky-Pirates", kind: "pirate kind (original, friendly)", realms: ["sky", "aquatic", "cartoon"], body: "biped", scare: "friendly", features: ["ears-pointy", "tail", "crest"], skin: "sun-and-salt skin of many ancestries, coat-of-many-flags", gait: "swaggering deck-roll walk", voice: "booming sea-shanty cheer", culture: "sky-ship crews who 'steal' only lost cargo and return it for cake; treasure maps to libraries", greeting: "“Ahoy! Come aboard, no plundering, promise.”", ability: "sky-sailing and storm-dodging", hue: 198, icon: "🏴‍☠️" },
  { id: "gloomfang", name: "Gloomfang Cave Monsters", kind: "monster kind (original)", realms: ["horror", "shadow", "crystal"], body: "quadruped", scare: "scary", features: ["horns", "fangs", "claws", "spikes", "glow-eyes", "tail"], skin: "basalt hide with crystal spines", gait: "lumbering prowl, claws sparking on stone", voice: "cave-echo growl (translated by their keeper bells)", culture: "cave guardians who hoard echoes; scary look, strict rules — polite guests pass, rude ones get lost (safely, with snacks)", greeting: "“GRRR… (keeper bell: 'papers, please.')”", ability: "echo-sight and tunnel-shaping", hue: 276, icon: "👹" },
  { id: "cloverkin", name: "Cloverkin Luckfolk", kind: "leprechaun-kind luck folk (original)", realms: ["fantasy", "cartoon", "plant", "town"], body: "biped", scare: "friendly", features: ["ears-pointy", "mane", "glow-eyes"], skin: "rosy skin, copper-and-clover hair, luck-spark freckles", gait: "jaunty skip, occasionally walking on rainbow edges", voice: "merry, riddle-loving, laughs mid-sentence", culture: "rainbow-end treasure banks that lend luck to kind neighbors, shoe-craft guilds, clover festivals — original luckfolk, no copied mascot or caricature", greeting: "“Luck to you! Mind the clover, it's counting.”", ability: "luck-bending small chances and rainbow shortcuts", hue: 132, icon: "🍀" },
  { id: "elderwyrm", name: "Elderwyrm True Dragons", kind: "full dragon citizens (original)", realms: ["fantasy", "sky", "elemental", "cosmic"], body: "quadruped", scare: "mild", features: ["wings", "horns", "tail", "scales", "crest", "claws", "glow-eyes"], skin: "vast jewel scales, companion-scale juveniles to elder sky-whales of dragons", gait: "ground-shaking stride, soaring flight, careful tiptoe in markets", voice: "deep resonant rumble, surprisingly bookish", culture: "dragon citizen councils, story-hoard libraries, sky-lane traffic law written by dragons themselves", greeting: "“Small friend, big welcome. Mind the tail — it has right of way.”", ability: "elemental breath (campfire-safe settings), flight, ancient memory", hue: 262, icon: "🐲" },
  { id: "aurelune", name: "Aurelune Dawnwing Angels", kind: "angel-kind (original, respectful fictional)", realms: ["light", "sky", "spirit", "fantasy"], body: "biped", scare: "friendly", features: ["wings", "halo", "glow-eyes", "ears-pointy"], skin: "radiant skin with dawn-feather wings in ivory, gold and rose", gait: "glides on wingbeats, walks with choir grace", voice: "choir-soft and clear", culture: "cloud-city messengers, guardians and healers of Aurelion Empyrean; kindness quests, rescue flights, libraries of light — a respectful fictional heaven planet, not a claim about any real faith", greeting: "“Peace on your road, traveler. May I carry that burden a while?”", ability: "healing light and safe-passage blessings", hue: 46, icon: "🪽" },
  { id: "emberfiend", name: "Emberfiend Ashcourt Demons", kind: "demon-kind (original, family-safe cartoon)", realms: ["horror", "shadow", "elemental", "spirit"], body: "biped", scare: "mild", features: ["horns", "wings-bat", "tail", "fangs", "glow-eyes", "claws"], skin: "obsidian-to-ember skin with lava-glow patterns", gait: "theatrical stride, tail lashing when bargaining", voice: "velvet menace that melts into respect for clever kindness", culture: "volcanic obsidian cities of Emberfall Abyss, contract-scroll markets, portal customs houses — a respectful fictional hell planet; cartoon magic duels, diplomacy and redemption rewarded, no gore or real occult anything", greeting: "“Well, well. A guest in the Abyss. Bargain, duel, or tea?”", ability: "ember portals and bargain illusions", hue: 16, icon: "😈" },
  { id: "cinderghoul", name: "Cinderghoul Gate Wardens", kind: "ghoul-kind (original)", realms: ["horror", "shadow", "elemental"], body: "biped", scare: "scary", features: ["claws", "fangs", "glow-eyes", "ears-long", "spikes"], skin: "ash-pale skin with cinder freckles", gait: "hunched prowl, key rings chiming", voice: "echoing whisper translated by keeper bells", culture: "ash-storm gate wardens of Emberfall who check portal papers and secretly feed lost travelers; scary-labelled, strict rules, soft hearts", greeting: "“Papers… or a riddle. Lost ones get soup.”", ability: "echo-sight and portal-key keeping", hue: 20, icon: "🔥" },
  { id: "runestorm", name: "Runestorm Skyborn", kind: "northern god-kind (original counterparts)", realms: ["ice", "sky", "elemental", "fantasy", "spirit", "cosmic"], body: "biped", scare: "friendly", features: ["crest", "mane", "glow-eyes", "halo"], skin: "storm-weathered skin with rune-light markings", gait: "fjord-striding, aurora cloak billowing", voice: "booming feast-hall warmth, riddle speech", culture: "aurora fjords and rune halls of Valstorm Reach; original counterparts to northern god archetypes — storm sage, thunder prince, trickster, bloomshield guardian, fate-weavers — coined names, emblems, weapons and quests, no copied movie or game versions", greeting: "“Hail, traveler! Feast first, fate after.”", ability: "storm calling, rune wisdom, aurora flight", hue: 205, icon: "⚡" },
  { id: "patchwork", name: "Patchwork Hearth Monsters", kind: "friendly monster kind (original)", realms: ["cartoon", "horror", "town"], body: "biped", scare: "friendly", features: ["horns", "fangs", "fur", "tail", "claws"], skin: "stitched-soft patchwork hide in cozy colors, button-bright eyes", gait: "clumsy gentle stomps, apologizes to furniture", voice: "big voice, tiny shy words", culture: "monster-under-the-bed union (they guard kids from bad dreams), blanket-fort architects", greeting: "“Hi. I'm scary. …Was that okay?”", ability: "bad-dream eating and blanket-fort building", hue: 288, icon: "🧸" },
];

export const SPECIES_BY_ID: Record<string, SpeciesFamily> =
  Object.fromEntries(SPECIES.map((s) => [s.id, s]));

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: () => number, arr: readonly T[]) => arr[Math.floor(r() * arr.length)];

export interface SpeciesPlanetInput {
  id: string; name?: string; cls?: string; genre?: string;
  setting?: string; subcollection?: string; genre_tags?: string[];
  cartoon_family?: string; horror_family?: string;
}

const REALM_KEYS: [Realm, RegExp][] = [
  ["horror", /horror|gothic|haunted|vampire|werewolf|ghost|nightmare|dread|shadow ship|moonless/i],
  ["cartoon", /cartoon|diorama|satire|animated|animation/i],
  ["underwater", /underwater|ocean|deep-sea|\bsea\b|tide|lagoon|reef/i],
  ["ice", /\bice\b|snow|frost|winter|aurora|glacier/i],
  ["desert", /desert|dune|sand|oasis|canyon/i],
  ["jungle", /jungle|forest|grove|wild|garden/i],
  ["crystal", /crystal|gem|prism|geode/i],
  ["mecha", /mecha|robot|android|cyber|mech|machine/i],
  ["cosmic", /cosmic|space|star|nebula|galaxy|void|orbit|alien/i],
  ["scifi", /sci-fi|science fiction|cyberpunk|station|future|tech/i],
  ["fantasy", /fantasy|magic|wizard|dragon|kingdom|quest|rpg|medieval/i],
  ["sky", /sky|floating|cloud|airship|wing/i],
  ["spirit", /spirit|ghost|haunted|soul|mythology|heaven|hell|angel|demon|god/i],
  ["shadow", /shadow|dark|void|night|hell|abyss|demon|ghoul/i],
  ["light", /light|dawn|\bsun\b|radiant|holy|celestial|heaven|angel|empyrean/i],
  ["plant", /plant|mushroom|spore|bloom/i],
  ["insectoid", /insect|hive|moth|beetle/i],
  ["reptilian", /reptil|dragon|lizard|serpent/i],
  ["avian", /avian|bird|owl|phoenix|gryphon/i],
  ["mammalian", /beast|wolf|fox|bear|animal/i],
  ["aquatic", /aquatic|mermaid|tide|wave/i],
  ["elemental", /elemental|\bfire\b|ember|storm|flame|volcanic|hell/i],
  ["town", /town|city|village|market|slice|workplace|diner|school/i],
];

export function planetRealms(p: SpeciesPlanetInput): Realm[] {
  const text = [p.genre, p.setting, p.subcollection, p.cartoon_family,
    p.horror_family, ...(p.genre_tags ?? [])].filter(Boolean).join(" ");
  const found = REALM_KEYS.filter(([, re]) => re.test(text)).map(([r]) => r);
  if (p.subcollection === "Horror Planets" && !found.includes("horror")) found.unshift("horror");
  if (p.subcollection === "TV Cartoon Planets" && !found.includes("cartoon")) found.unshift("cartoon");
  if (!found.length) {
    found.push(p.cls === "game" ? "fantasy" : p.cls === "movie" ? "town"
      : p.cls === "tv" ? "cartoon" : "scifi");
  }
  return Array.from(new Set(found)).slice(0, 5);
}

export interface SpeciesMixEntry { family: SpeciesFamily; share: number; }

/** Seeded species mix for a planet. Non-human/mixed majority on
 * fantasy/sci-fi/horror/cartoon/alien worlds; humans where fitting. */
export function planetSpeciesMix(p: SpeciesPlanetInput): SpeciesMixEntry[] {
  const realms = planetRealms(p);
  const r = rng(hash(`species-mix|${p.id}|${realms.join(",")}`));
  const scored = SPECIES.map((f) => {
    const matches = realms.filter((realm) => f.realms.includes(realm)).length;
    let score = (0.3 + r() * 0.45) * (1 + matches * 3.4);
    // Horror-leaning kinds stay out of worlds they do not fit
    // (no demons on creature-comedy isles, no ghouls in gardens).
    if (f.realms.includes("horror") && !realms.includes("horror")
        && !f.realms.some((x) => x !== "horror" && realms.includes(x))) {
      score *= 0.22;
    }
    if (f.id === "human") {
      const humanFits = realms.includes("town") && !realms.includes("horror");
      score = humanFits ? 2.4 + r() * 1.2 : 0.3 + r() * 0.35;
    }
    if (f.scare === "scary" && !realms.includes("horror")) score *= 0.2;
    return { family: f, score: score * score };
  }).sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 6);
  const total = top.reduce((s, e) => s + e.score, 0);
  return top.map((e) => ({ family: e.family, share: Math.round((e.score / total) * 100) }));
}

const BUILDS = ["towering and broad", "slim and graceful", "compact and sturdy",
  "long-limbed and elegant", "round and huggable", "athletic and springy",
  "regal and statuesque", "small and zippy"];
const HEIGHTS = ["knee-high to a human", "about human height", "a head taller than most humans",
  "twice human height", "small enough to ride a shoulder", "doorway-ducking tall"];
const EYES = ["two bright eyes", "three eyes in a triangle", "one great gentle eye",
  "two eyes plus light-sensing brow spots", "star-pupiled eyes", "eyes that change color with mood"];
const OUTFITS = ["layered festival robes with planet-pattern trim", "patched explorer coat with many pockets",
  "enamel-bright ceremonial armor", "cozy knitted market clothes", "star-chart cloak",
  "tool-belt work gear", "royal sash and signet", "rain-proof traveler wraps"];
const ACCESSORIES = ["a lantern staff", "a story-scroll satchel", "a crystal focus pendant",
  "a tiny companion drone", "a carved quest token", "a musical instrument",
  "a map tube", "a seed pouch", "a bell of safe passage"];
const EFFECTS = ["sparkle trail", "soft glow aura", "petal drift", "ember motes",
  "frost sparkles", "shadow wisps", "starlight shimmer", "bubble pops"];
const PERSONALITIES = ["brave and kind", "mischievous but loyal", "wise and patient",
  "shy until the music starts", "bold explorer", "gentle healer",
  "witty inventor", "calm guardian", "dramatic storyteller", "curious collector"];
const JOBS = ["market keeper", "citizen teacher", "quest giver", "storyteller",
  "shipwright", "garden tender", "archive guide", "festival host",
  "creature caretaker", "portal warden", "song keeper", "mini-quest giver"];

export interface CitizenSpecies {
  family: SpeciesFamily;
  heritage: SpeciesFamily | null;   // mixed-ancestry second family
  label: string;                    // display label
  isHuman: boolean;
  isHybrid: boolean;
  anatomy: string;
  build: string; height: string; eyes: string;
  outfit: string; accessory: string; effect: string;
  personality: string; job: string;
  culture: string; greeting: string; ability: string;
  gait: string; voice: string; scare: Scare;
  features: string[];
  hue: number; accentHue: number;
  fingerprint: string;
  questHook: string;
  archetype: CharacterArchetype; // research-derived genre archetype, transformed original
}

export function citizenSpecies(
  p: SpeciesPlanetInput, seedKey: string, forceFamilyId?: string,
  forceHeritageId?: string,
): CitizenSpecies {
  const mix = planetSpeciesMix(p);
  const r = rng(hash(`citizen-species|${p.id}|${seedKey}`));
  const roll = r() * 100;
  let acc = 0; let primary = mix[0].family;
  for (const e of mix) { acc += e.share; if (roll <= acc) { primary = e.family; break; } }
  if (forceFamilyId && SPECIES_BY_ID[forceFamilyId]) {
    primary = SPECIES_BY_ID[forceFamilyId];
  }
  // ~30% mixed-ancestry heritage from another family in the mix
  // (or the wider taxonomy), combining visible traits.
  let heritage: SpeciesFamily | null = null;
  if (forceHeritageId && SPECIES_BY_ID[forceHeritageId]
      && forceHeritageId !== primary.id) {
    heritage = SPECIES_BY_ID[forceHeritageId];
  } else if (r() < 0.3) {
    const pool = [...mix.map((e) => e.family),
      SPECIES[Math.floor(r() * SPECIES.length)]]
      .filter((f) => f.id !== primary.id);
    heritage = pool[Math.floor(r() * pool.length)] ?? null;
  }
  const features = Array.from(new Set([
    ...primary.features,
    ...(heritage ? heritage.features.slice(0, 2) : []),
  ]));
  const build = pick(r, BUILDS); const height = pick(r, HEIGHTS);
  const eyes = pick(r, EYES); const outfit = pick(r, OUTFITS);
  const accessory = pick(r, ACCESSORIES); const effect = pick(r, EFFECTS);
  const personality = pick(r, PERSONALITIES); const job = pick(r, JOBS);
  const hue = (primary.hue + Math.floor(r() * 50) - 25 + 360) % 360;
  const accentHue = heritage
    ? (heritage.hue + Math.floor(r() * 40)) % 360
    : (hue + 120 + Math.floor(r() * 80)) % 360;
  const label = heritage
    ? `${primary.name} × ${heritage.name} (mixed ancestry)`
    : primary.name;
  const anatomy = `${build}, ${height}; ${eyes}; ${primary.skin}` +
    (heritage ? ` blended with ${heritage.skin}` : "") +
    `; features: ${features.join(", ")}`;
  const archetype = citizenArchetype(planetRealms(p), `${p.id}|${seedKey}|${primary.id}`);
  const fingerprint = hash(`${p.id}|${seedKey}|${primary.id}|${heritage?.id ?? "-"}|${features.join(".")}|${hue}|${archetype.id}`)
    .toString(36);
  return {
    family: primary, heritage, label,
    isHuman: primary.id === "human" && !heritage,
    isHybrid: !!heritage,
    anatomy, build, height, eyes, outfit, accessory, effect,
    personality, job,
    culture: heritage
      ? `${primary.culture}; raised between two homes — also ${heritage.culture}`
      : primary.culture,
    greeting: primary.greeting,
    ability: heritage
      ? `${primary.ability}; a touch of ${heritage.ability}`
      : primary.ability,
    gait: primary.gait, voice: primary.voice,
    scare: primary.scare === "scary" || heritage?.scare === "scary"
      ? (planetRealms(p).includes("horror") ? "scary" : "mild")
      : primary.scare,
    features, hue, accentHue, fingerprint,
    archetype,
    questHook: `${job} work on ${p.name ?? "this planet"} needs a ${primary.kind.split(" (")[0]}'s ${primary.ability.split(" and ")[0]} — a mini-quest with a chapter-two hook.`,
  };
}

export interface PlanetTheme {
  themeName: string; motif: string; paletteNote: string;
  homeworldLabel: string; majorityFamily: SpeciesFamily;
  majorityShare: number; worldKind: "homeworld" | "majority" | "mixed";
}
/** Species homeworld / majority / mixed-world designation plus a
 *  coined per-planet theme applied to citizens, clothing, emblems,
 *  architecture, props, story, loot and checkpoint shrines —
 *  coherent inside the planet, different planet to planet. */
export function planetTheme(p: SpeciesPlanetInput): PlanetTheme {
  const mix = planetSpeciesMix(p);
  const realms = planetRealms(p);
  const r = rng(hash(`theme|${p.id}|${realms.join(",")}`));
  const top = mix[0];
  const worldKind = top.share >= 30 ? "homeworld"
    : top.share >= 22 ? "majority" : "mixed";
  const themeWords: Record<string, string[]> = {
    horror: ["Moonless Manor", "Fogbell", "Candlelit Crypt", "Whispering Library"],
    cartoon: ["Paper-Diorama", "Candy-Color", "Bounce-Ball", "Halftone"],
    fantasy: ["Ribbon-and-Rune", "Dragon-Song", "Clover-Crown", "Starwood"],
    scifi: ["Neon Orbit", "Crystal Circuit", "Void-Sail", "Chrome Garden"],
    underwater: ["Pearl-Tide", "Coral-Lantern", "Deep-Song", "Lagoon-Glass"],
    cosmic: ["Nebula Drift", "Comet-Tail", "Starwoven", "Void-Lantern"],
    town: ["Market-Day", "Hearth-and-Harbor", "Festival-Bunting", "Cozy-Lantern"],
  };
  const pool = themeWords[realms[0]] ?? themeWords.fantasy;
  const themeName = `${pool[Math.floor(r() * pool.length)]} ${top.family.name.split(" ")[0]} Theme`;
  return {
    themeName,
    motif: pick(r, [
      "embroidered spiral moons on every hem and banner",
      "lantern-glass beads in hair, doorways and checkpoint shrines",
      "checker festival ribbons on uniforms, stalls and ship sails",
      "crystal rivets and constellation stitching on armor and robes",
      "leaf-and-wave carvings on homes, props and quest tokens",
      "gear-flower motifs on emblems, tools and market awnings",
    ]),
    paletteNote: `signature hue ${top.family.hue}° with ${realms.join("/")} accents`,
    homeworldLabel: worldKind === "homeworld"
      ? `${top.family.icon} ${top.family.name} homeworld (${top.share}% of citizens; minority districts of ${mix.slice(1, 4).map((e) => e.family.name).join(", ")})`
      : worldKind === "majority"
        ? `${top.family.icon} ${top.family.name}-majority world (${top.share}%), mixed districts throughout`
        : `🌍 Mixed-ancestry world — no single majority; ${mix.slice(0, 3).map((e) => `${e.family.name} ${e.share}%`).join(", ")}`,
    majorityFamily: top.family, majorityShare: top.share, worldKind,
  };
}

/** Avatar/companion creator options: every family + hybrid note. */
export const CREATOR_SPECIES_OPTIONS: string[] = [
  ...SPECIES.map((s) => `${s.name} — ${s.kind}`),
  "Mixed ancestry — pick any two families and blend their traits",
];

export const SPECIES_CREDITS_NOTE =
  "Ambient species life is free to watch. Talking, quests, creating " +
  "or customizing a character costs credits shown first, charged " +
  "only on success; owner James is always free. Credit Pack Store " +
  "is on every planet; packs never raise planet allowance; no refunds.";
