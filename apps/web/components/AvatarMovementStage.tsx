"use client";
/* Avatar + companion human movement stage (Dec 23, 2026, James:
 * "move their avatars like real human beings move by walking and
 * picking up stuff ... by voice command. Or using their touch
 * screens. Or a controller ... tell their companion what to do").
 *
 * One movement engine (lib/avatarMovement) driven by every input:
 * voice/text commands, tap-to-move, virtual joystick, WASD/arrows,
 * gamepad sticks/buttons. Avatar walks/runs with stride bob + arm
 * swing, turns, stops, collides, picks up / carries / drops objects.
 * Companion follows, stays, comes, fetches, scouts, guards, emotes,
 * talks — commanded by voice, buttons, or controller.
 *
 * Credits: walking/navigation/accessibility movement is FREE.
 * Collecting a quest item and story-character talk cost 1 credit on
 * success (owner free forever) via the server receipt; insufficient
 * balance opens the Credit Pack Store through the shortfall watcher.
 * Voice listening only runs after you tap the mic in the open app —
 * no background/locked-phone wake word is claimed. */
import { useEffect, useRef, useState } from "react";
import Card from "@/components/Card";
import {
  Actor, Obstacle, WorldObject, companionTarget, makeActor,
  nearestObject, stepActor,
} from "@/lib/avatarMovement";
import { parseVoiceCommand, CompanionAction } from "@/lib/voiceCommands";
import { chargeLocalTool } from "@/lib/localToolCharge";
import LivingFace from "@/components/LivingFace";
import { Expression, expressionForText } from "@/lib/livingFace";
import type { PlanetScene } from "@/lib/planetScene";
import { sceneFineDetail } from "@/lib/fineDetailV31";

const OBSTACLES: Obstacle[] = [
  { x: 30, y: 22, r: 5, label: "Moon fountain" },
  { x: 68, y: 40, r: 6, label: "Story tree" },
  { x: 52, y: 14, r: 4, label: "Crystal rock" },
];
const PLACES: Record<string, { x: number; y: number; icon: string }> = {
  market: { x: 14, y: 14, icon: "🛒" },
  library: { x: 86, y: 12, icon: "📚" },
  portal: { x: 88, y: 50, icon: "🌀" },
  garden: { x: 14, y: 50, icon: "🌿" },
  keeper: { x: 58, y: 30, icon: "🧙" },
};
const OBJECTS: WorldObject[] = [
  { id: "crystal", name: "Star Crystal", icon: "💎", x: 42, y: 46, questItem: true },
  { id: "key", name: "Moon Key", icon: "🗝️", x: 80, y: 28, questItem: true },
  { id: "scroll", name: "Story Scroll", icon: "📜", x: 22, y: 34 },
  { id: "apple", name: "Glow Apple", icon: "🍎", x: 62, y: 52 },
];
const KEEPER_LINES = [
  "Keeper Luma: “Every planet's little story echoes the Three Hidden Moons. Bring me a Star Crystal and I'll show you the next clue.”",
  "Keeper Luma: “Your companion can fetch what your hands can't reach. Tell them: companion, fetch.”",
  "Keeper Luma: “Walk, run, tap, steer, or just tell your avatar where to go. The Multiverse listens.”",
];

function Figure({ actor, hue, label, carryingIcon, reduced, seed, expression, talkingText }: {
  actor: Actor; hue: number; label: string;
  carryingIcon?: string; reduced: boolean;
  seed: string; expression: Expression; talkingText?: string;
}) {
  const moving = actor.state === "walk" || actor.state === "run";
  const bob = reduced || !moving ? 0 : Math.abs(Math.sin(actor.walkPhase)) * 3;
  const swing = reduced || !moving ? 0 : Math.sin(actor.walkPhase) * 24;
  const flip = Math.cos(actor.facing) < 0 ? -1 : 1;
  return (
    <div aria-label={`${label}, ${actor.state}`}
      className="absolute -translate-x-1/2 -translate-y-full text-center"
      style={{ left: `${actor.pos.x}%`, top: `${(actor.pos.y / 62) * 100}%`,
               width: 44, zIndex: Math.round(actor.pos.y) }}>
      {carryingIcon && <div className="text-base leading-none">{carryingIcon}</div>}
      <div style={{ transform: `translateY(${-bob}px)`, marginBottom: -18 }}>
        <LivingFace seed={seed} name={label} expression={expression}
          talkingText={talkingText} size={46} reducedMotion={reduced} />
      </div>
      <svg viewBox="0 0 44 56" width="44" height="56" role="img"
        aria-label={label}
        style={{ transform: `translateY(${-bob}px) scaleX(${flip})` }}>
        <line x1="22" y1="16" x2="22" y2="34" stroke={`hsl(${hue} 75% 55%)`}
          strokeWidth="7" strokeLinecap="round" />
        <line x1="22" y1="20" x2={22 - 9} y2={30 + swing / 4}
          stroke={`hsl(${hue} 70% 62%)`} strokeWidth="4" strokeLinecap="round"
          transform={`rotate(${swing} 22 20)`} />
        <line x1="22" y1="20" x2={22 + 9} y2={30 - swing / 4}
          stroke={`hsl(${hue} 70% 62%)`} strokeWidth="4" strokeLinecap="round"
          transform={`rotate(${-swing} 22 20)`} />
        <line x1="22" y1="34" x2={22 - 7} y2={50 - swing / 3}
          stroke="#1e293b" strokeWidth="5" strokeLinecap="round"
          transform={`rotate(${-swing} 22 34)`} />
        <line x1="22" y1="34" x2={22 + 7} y2={50 + swing / 3}
          stroke="#1e293b" strokeWidth="5" strokeLinecap="round"
          transform={`rotate(${swing} 22 34)`} />
      </svg>
      <div className="text-[10px] font-semibold text-white drop-shadow">{label}</div>
    </div>
  );
}

const DEFAULT_SCENE: PlanetScene = {
  title: "🚶 Avatar & Companion Movement — voice, touch, keys, controller",
  sky: "linear-gradient(180deg,#1e1b4b 0%,#312e81 45%,#14532d 100%)",
  places: PLACES, obstacles: OBSTACLES, objects: OBJECTS, citizens: [],
  keeperName: "Keeper Luma", keeperLines: KEEPER_LINES,
  seedPrefix: "stage",
  crowdNote: "Near citizens show full living faces; wider crowds are summarized for phone performance (LOD).",
};

export default function AvatarMovementStage({ scene: sceneProp }: { scene?: PlanetScene } = {}) {
  const scene = sceneProp ?? DEFAULT_SCENE;
  const PLACES = scene.places;
  const OBSTACLES = scene.obstacles;
  const KEEPER_LINES = scene.keeperLines;
  const objectsRef = useRef<WorldObject[]>(scene.objects.map((o) => ({ ...o })));
  const avatar = useRef<Actor>(makeActor(50, 44));
  const companion = useRef<Actor>(makeActor(44, 48));
  const input = useRef<{ x: number; y: number } | null>(null);
  const voiceMove = useRef<{ x: number; y: number; run: boolean } | null>(null);
  const keys = useRef<Set<string>>(new Set());
  const padButtons = useRef<boolean[]>([]);
  const taken = useRef<Set<string>>(new Set());
  const [mode, setMode] = useState<"follow" | "stay" | "come" | "fetch" | "scout" | "guard">("follow");
  const modeRef = useRef(mode); modeRef.current = mode;
  const [inventory, setInventory] = useState<WorldObject[]>([]);
  const [log, setLog] = useState<string[]>([
    "You arrive in the plaza. Walk with voice, touch, keys, or controller — movement is free.",
  ]);
  const [caption, setCaption] = useState("");
  const [command, setCommand] = useState("");
  const [listening, setListening] = useState(false);
  const [speak, setSpeak] = useState(false);
  const [reduced, setReduced] = useState(false);
  const reducedRef = useRef(reduced); reducedRef.current = reduced;
  const [, setFrame] = useState(0);
  const talkIdx = useRef(0);
  const busy = useRef(false);

  /* v39 in-scene citizen talk/quest: clicking a citizen in the scene
   * opens their dialogue (speech-to-speech opener + voice/typed
   * reply). Preview/opener free; accepting their mini-quest charges
   * 1 credit on success via the existing allowlisted "avatar-talk"
   * server receipt (owner James 0, failure uncharged). Quest state
   * (accepted/done, claim-once) is saved on this device per scene
   * and labelled as such — no server quest row is claimed. */
  type CitizenQuestState = "accepted" | "done";
  const [dialogue, setDialogue] = useState<
    (typeof scene.citizens)[number] | null>(null);
  const [questStates, setQuestStates] =
    useState<Record<string, CitizenQuestState>>({});
  const [reply, setReply] = useState("");
  const [citizenLine, setCitizenLine] = useState("");
  const questStoreKey = `moa-citizen-quests:${scene.seedPrefix}`;
  useEffect(() => {
    try {
      const raw = localStorage.getItem(questStoreKey);
      if (raw) setQuestStates(JSON.parse(raw) as Record<string, CitizenQuestState>);
    } catch { /* on-device quest state is best-effort */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questStoreKey]);
  const saveQuestState = (seed: string, state: CitizenQuestState) => {
    setQuestStates((prev) => {
      const next = { ...prev, [seed]: state };
      try { localStorage.setItem(questStoreKey, JSON.stringify(next)); }
      catch { /* private mode — state still reflects this session */ }
      return next;
    });
  };

  const say = (line: string) => {
    setCaption(line);
    setLog((l) => [line, ...l].slice(0, 6));
    if (speak && typeof speechSynthesis !== "undefined") {
      speechSynthesis.cancel();
      speechSynthesis.speak(new SpeechSynthesisUtterance(
        line.replace(/^[A-Za-z ]+:\s*/, "").slice(0, 240)));
    }
  };

  async function collect(obj: WorldObject, byCompanion = false) {
    if (taken.current.has(obj.id) || busy.current) return;
    if (obj.questItem) {
      busy.current = true;
      const receipt = await chargeLocalTool("avatar-collect");
      busy.current = false;
      if (!receipt.ok) { say(receipt.error); return; }
      say(`${byCompanion ? "Companion fetched" : "You collected"} the ${obj.name}! Quest item secured. ${receipt.creditsCharged ? "1 credit charged." : "Owner/free: 0 credits."}`);
    } else {
      say(`${byCompanion ? "Companion brought" : "You picked up"} the ${obj.name}.`);
    }
    taken.current.add(obj.id);
    setInventory((inv) => [...inv, obj]);
    avatar.current = { ...avatar.current, carrying: null };
    companion.current = { ...companion.current, carrying: null };
    if (byCompanion) setMode("follow");
  }

  function pickup() {
    const obj = nearestObject(avatar.current.pos, objectsRef.current, taken.current, 8);
    if (!obj) { say("Nothing within reach — walk closer to a glowing object, then say pick up."); return; }
    if (obj.questItem) { void collect(obj); return; }
    taken.current.add(obj.id);
    avatar.current = { ...avatar.current, carrying: obj.id };
    say(`You picked up the ${obj.name} and carry it overhead. Say drop to put it down.`);
  }
  function drop() {
    const id = avatar.current.carrying;
    if (!id) { say("You're not carrying anything."); return; }
    const obj = objectsRef.current.find((o) => o.id === id);
    if (obj) { obj.x = avatar.current.pos.x + 3; obj.y = avatar.current.pos.y + 2; }
    taken.current.delete(id);
    avatar.current = { ...avatar.current, carrying: null };
    say(`You put down the ${obj?.name ?? "item"}.`);
  }
  async function talk() {
    const k = PLACES.keeper ?? Object.values(PLACES)[0];
    const d = Math.hypot(avatar.current.pos.x - k.x, avatar.current.pos.y - k.y);
    if (d > 14) {
      avatar.current = { ...avatar.current, target: { x: k.x - 4, y: k.y + 3 } };
      say(`Walking to ${scene.keeperName} — say talk again when you arrive.`);
      return;
    }
    if (busy.current) return;
    busy.current = true;
    const receipt = await chargeLocalTool("avatar-talk");
    busy.current = false;
    if (!receipt.ok) { say(receipt.error); return; }
    say(KEEPER_LINES[talkIdx.current++ % KEEPER_LINES.length] +
      (receipt.creditsCharged ? " (1 credit)" : " (owner free)"));
  }

  const questItem = scene.objects.find((o) => o.questItem);
  const citizenQuestText = (cit: (typeof scene.citizens)[number]) =>
    questItem
      ? `Bring me the ${questItem.icon} ${questItem.name} glowing in this scene, and I'll share what I know about the Three Hidden Moons echo here.`
      : `Help a neighbor here, then report back to me for the next clue.`;
  const citizenOpener = (cit: (typeof scene.citizens)[number]) =>
    `${cit.name}: "Well met, traveler. I'm the ${cit.role} here` +
    `${cit.speciesLabel ? ` — ${cit.speciesLabel}` : ""}. ` +
    `${questStates[cit.seed] === "done"
      ? "You already helped me — the plaza remembers. Thank you."
      : questStates[cit.seed] === "accepted"
        ? "Still on my mini-quest? " + citizenQuestText(cit)
        : "I have a mini-quest, if you're willing: " + citizenQuestText(cit)}"`;
  function speakLine(line: string) {
    try {
      if (typeof speechSynthesis === "undefined") return;
      speechSynthesis.cancel();
      speechSynthesis.speak(new SpeechSynthesisUtterance(
        line.replace(/^[^:"]+:\s*"?/, "").replace(/"$/, "").slice(0, 280)));
    } catch { /* captions/text always remain */ }
  }
  function openCitizenDialogue(cit: (typeof scene.citizens)[number]) {
    setDialogue(cit);
    setReply("");
    const opener = citizenOpener(cit);
    setCitizenLine(opener);
    // Walk over to them (teleport under reduced motion), like keeper talk.
    avatar.current = reducedRef.current
      ? { ...avatar.current, pos: { x: cit.x - 4, y: cit.y + 4 }, target: null }
      : { ...avatar.current, target: { x: cit.x - 4, y: cit.y + 4 } };
    say(`Talking with ${cit.name}, ${cit.role}. Dialogue preview is free; accepting their mini-quest is 1 credit shown first (owner 0).`);
    // Mobile/a11y: the dialogue panel sits below the stage — bring it
    // into view and move focus to its heading (reduced-motion: jump).
    setTimeout(() => {
      const el = document.getElementById("citizen-dialogue-heading");
      el?.scrollIntoView({ block: "nearest",
        behavior: reducedRef.current ? "auto" : "smooth" });
      el?.focus({ preventScroll: true });
    }, 60);
  }
  /* v41 citizen dialogue depth: festival / weather-sky / quest-help
   * topic lines, seeded deterministically per citizen+scene so the
   * same citizen answers consistently. Topic chat is part of the
   * free dialogue preview; accepting the mini-quest keeps its
   * existing 1-credit-on-success charge (owner James 0). */
  const citizenTopicLine = (
    cit: (typeof scene.citizens)[number],
    topic: "festival" | "weather" | "quest-help",
  ) => {
    let h = 2166136261;
    const seed = `${scene.seedPrefix}|${cit.seed}|topic-v41|${topic}`;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619);
    }
    const pickFrom = (arr: string[]) => arr[(h >>> 0) % arr.length];
    if (topic === "festival") return `${cit.name}: "${pickFrom([
      `Festival days, I wear my good trim and my ${cit.role} tools get ribbons. Come back when the lanterns go up — the whole plaza sings the first verse together.`,
      `Our festival route passes right by my spot. I save the corner for elders and small citizens, and I always keep a spare ribbon for a traveler.`,
      `When the festival drums start, even the shadow echoes keep time. Help with my mini-quest before then and I'll save you a place on the route.`,
      `Festival food first, festival feelings second, festival parade third — that is the order my grandmother taught, and she was never wrong about a celebration.`,
    ])}"`;
    if (topic === "weather") return `${cit.name}: "${pickFrom([
      `Sky over this scene? ${scene.crowdNote ? "Calm enough for citizens to gather" : "Clear and kind"} — watch the moons tonight, they tell us when to plant, parade, or stay in and tell stories.`,
      `Weather here follows the story, traveler. A bright sky before a quest, a thoughtful fog after. Either way, my ${cit.role} work goes on under it.`,
      `If the wind picks up, follow the lanterns — they lean toward shelter and soup. If it rains, we hold the festival anyway, just with doubled lanterns.`,
      `I read the sky the way others read the quest board: sun for errands, stars for promises, and that one bright moon for remembering who helped us.`,
    ])}"`;
    return `${cit.name}: "${pickFrom([
      `Quest help, gladly: ${citizenQuestText(cit)} Your companion can fetch, your journal remembers, and checkpoints keep your progress — accepting is 1 credit on success, owner free, and reporting back here is included.`,
      `Stuck? Talk to neighbors, check the glowing quest item in this scene, and use the free hints — kindness paths always work here. My ask stands: ${citizenQuestText(cit)}`,
      `Help travels in circles here: finish a citizen mini-quest and the next citizen's door opens easier. Mine first, if you're willing — accept below, 1 credit on success, owner James 0.`,
    ])}"`;
  };
  function citizenTopic(topic: "festival" | "weather" | "quest-help") {
    if (!dialogue) return;
    const line = citizenTopicLine(dialogue, topic);
    setCitizenLine(line);
    if (speak) speakLine(line);
  }
  function citizenRespond(text: string, aloud: boolean) {
    if (!dialogue) return;
    const t = text.toLowerCase();
    const topicLine = /festival|parade|celebrat/.test(t)
      ? citizenTopicLine(dialogue, "festival")
      : /weather|sky|rain|storm|sun|moonlight|wind/.test(t)
        ? citizenTopicLine(dialogue, "weather")
        : /stuck|hint|how do i|quest help|help me/.test(t)
          ? citizenTopicLine(dialogue, "quest-help")
          : null;
    const line = topicLine ?? (/quest|help|task/.test(t)
      ? `${dialogue.name}: "${citizenQuestText(dialogue)} Accept below when ready — 1 credit, charged only on success, owner free."`
      : /moon/.test(t)
        ? `${dialogue.name}: "Three Hidden Moons, hidden in a dark place inside a dark room inside a dark place. My mini-quest earns the local echo of that clue — never the location itself."`
        : /hello|hi|hey|well met/.test(t)
          ? `${dialogue.name}: "And a bright day to you. Ask me about my quest, or the moons, or just accept and explore."`
          : `${dialogue.name}: "Heard you: \u201c${text.slice(0, 90)}\u201d. Around here we answer with kindness and a small quest. Ask about the festival, the weather and sky, quest help, or the moons."`);
    setCitizenLine(line);
    if (aloud || speak) speakLine(line);
  }
  function listenDialogue() {
    const w = window as unknown as {
      SpeechRecognition?: new () => any; // eslint-disable-line @typescript-eslint/no-explicit-any
      webkitSpeechRecognition?: new () => any; // eslint-disable-line @typescript-eslint/no-explicit-any
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      say("This browser has no speech recognition — type your reply instead. Nothing faked, nothing recorded.");
      return;
    }
    const rec = new Rec();
    rec.lang = "en-US"; rec.interimResults = false; rec.maxAlternatives = 1;
    setListening(true);
    rec.onresult = (e: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      const text = e.results?.[0]?.[0]?.transcript ?? "";
      setReply(text);
      if (text.trim()) citizenRespond(text, true); // speech in, speech out
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => { setListening(false); say("Mic didn't catch that — try again or type your reply."); };
    rec.start();
  }
  async function acceptCitizenQuest() {
    if (!dialogue || busy.current || questStates[dialogue.seed]) return;
    busy.current = true;
    const receipt = await chargeLocalTool("avatar-talk");
    busy.current = false;
    if (!receipt.ok) { say(receipt.error); return; }
    saveQuestState(dialogue.seed, "accepted");
    const line = `${dialogue.name}: "Quest accepted! ${citizenQuestText(dialogue)} ` +
      `${receipt.creditsCharged ? "(1 credit charged)" : "(owner free: 0 credits)"} ` +
      `Collecting the quest item itself is its own 1-credit success charge (owner 0); reporting back and claiming here is included, claim-once."`;
    setCitizenLine(line);
    say(line);
  }
  function claimCitizenQuest() {
    if (!dialogue || questStates[dialogue.seed] !== "accepted") return;
    saveQuestState(dialogue.seed, "done");
    const line = `${dialogue.name}: "You did it — thank you! Local clue echo: where lantern light pools twice, a Hidden Moon shadow passes once. (Clue echo only, never a location; reward claimed once on this device, no duplicate farming.)"`;
    setCitizenLine(line);
    say(line);
  }

  function companionCommand(action: CompanionAction) {
    if (action === "emote") {
      companion.current = { ...companion.current, state: "emote" };
      say("Companion does a happy spin-dance! ✨");
      setTimeout(() => { companion.current = { ...companion.current, state: "idle" }; }, 1200);
      return;
    }
    if (action === "talk") {
      say("Companion: “Right beside you! Say companion fetch and I'll grab the nearest treasure.”");
      return;
    }
    if (action === "help-quest") { setMode("fetch"); say("Companion helping with the quest — fetching the nearest collectible."); return; }
    setMode(action);
    say({ follow: "Companion following you.", stay: "Companion staying put.",
          come: "Companion coming to you.", fetch: "Companion fetching the nearest collectible.",
          scout: "Companion scouting ahead.", guard: "Companion guarding you." }[action]);
  }

  function runCommand(raw: string) {
    const cmd = parseVoiceCommand(raw);
    switch (cmd.kind) {
      case "move":
        voiceMove.current = { x: cmd.dx, y: cmd.dy, run: cmd.run };
        avatar.current = { ...avatar.current, target: null };
        say(cmd.label); break;
      case "stop":
        voiceMove.current = null; input.current = null;
        avatar.current = { ...avatar.current, target: null };
        say(cmd.label); break;
      case "goto": {
        const place = PLACES[cmd.place] ||
          Object.entries(PLACES).find(([k]) => cmd.place.includes(k))?.[1];
        if (place) {
          voiceMove.current = null;
          if (reducedRef.current) {
            avatar.current = { ...avatar.current, pos: { x: place.x, y: place.y - 3 }, target: null };
          } else {
            avatar.current = { ...avatar.current, target: { x: place.x, y: place.y - 3 } };
          }
          say(cmd.label);
        } else say(`I don't know “${cmd.place}” here. Try market, library, portal, garden, or keeper.`);
        break;
      }
      case "pickup": pickup(); break;
      case "drop": drop(); break;
      case "talk": void talk(); break;
      case "companion": companionCommand(cmd.action); break;
      case "navigate": case "open-store": case "search":
        say(cmd.label); window.location.href = cmd.route; break;
      default: say(cmd.label);
    }
  }
  const runRef = useRef(runCommand); runRef.current = runCommand;

  // Main loop: keyboard + joystick + voice-move + gamepad -> engine.
  useEffect(() => {
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      let vec = input.current;
      let run = false;
      const k = keys.current;
      const kx = (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0);
      const ky = (k.has("s") || k.has("arrowdown") ? 1 : 0) - (k.has("w") || k.has("arrowup") ? 1 : 0);
      if (kx || ky) { vec = { x: kx, y: ky }; run = k.has("shift"); }
      else if (voiceMove.current) { vec = voiceMove.current; run = voiceMove.current.run; }
      // Gamepad: left stick moves, A pick up, B drop, X talk, Y companion.
      try {
        const pad = navigator.getGamepads?.().find(Boolean);
        if (pad) {
          const ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0;
          if (Math.hypot(ax, ay) > 0.25) { vec = { x: ax, y: ay }; run = Math.hypot(ax, ay) > 0.85; }
          const pressed = pad.buttons.map((b) => b.pressed);
          const edge = (i: number) => pressed[i] && !padButtons.current[i];
          if (edge(0)) pickup();
          if (edge(1)) drop();
          if (edge(2)) void talk();
          if (edge(3)) companionCommand(modeRef.current === "fetch" ? "follow" : "fetch");
          padButtons.current = pressed;
        }
      } catch { /* no gamepad — touch/voice/keys still work */ }
      avatar.current = stepActor(avatar.current, vec, dt, OBSTACLES, run);
      const ct = companionTarget(modeRef.current, companion.current,
        avatar.current, objectsRef.current, taken.current);
      companion.current = stepActor(
        { ...companion.current, target: ct }, null, dt, OBSTACLES,
        modeRef.current === "fetch" || modeRef.current === "scout");
      // Companion fetch arrival -> collect (quest charge inside).
      if (modeRef.current === "fetch" && !companion.current.carrying) {
        const obj = nearestObject(companion.current.pos, objectsRef.current, taken.current, 4);
        if (obj) {
          if (obj.questItem) void collect(obj, true);
          else {
            taken.current.add(obj.id);
            companion.current = { ...companion.current, carrying: obj.id };
            say(`Companion picked up the ${obj.name} — bringing it to you.`);
          }
        }
      }
      if (companion.current.carrying &&
          Math.hypot(companion.current.pos.x - avatar.current.pos.x,
                     companion.current.pos.y - avatar.current.pos.y) < 6) {
        const obj = objectsRef.current.find((o) => o.id === companion.current.carrying);
        companion.current = { ...companion.current, carrying: null };
        if (obj) { setInventory((inv) => [...inv, obj]); say(`Companion delivered the ${obj.name} to your inventory.`); }
        setMode("follow");
      }
      setFrame((f) => f + 1);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const pending = sessionStorage.getItem("moa-pending-voice");
    if (pending) { sessionStorage.removeItem("moa-pending-voice"); runRef.current(pending); }
    const onVoice = (e: Event) =>
      runRef.current((e as CustomEvent<string>).detail || "");
    window.addEventListener("moa:voice-command", onVoice);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) setReduced(true);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("moa:voice-command", onVoice); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function listen() {
    const w = window as unknown as {
      SpeechRecognition?: new () => any; // eslint-disable-line @typescript-eslint/no-explicit-any
      webkitSpeechRecognition?: new () => any; // eslint-disable-line @typescript-eslint/no-explicit-any
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) { say("This browser has no speech recognition — type a command below, or use touch/keys/controller. Nothing faked."); return; }
    const rec = new Rec();
    rec.lang = "en-US"; rec.interimResults = false; rec.maxAlternatives = 1;
    setListening(true);
    rec.onresult = (e: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      const text = e.results?.[0]?.[0]?.transcript ?? "";
      setCommand(text); runRef.current(text);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => { setListening(false); say("Mic didn't catch that — try again or type the command."); };
    rec.start();
  }

  const joyRef = useRef<HTMLDivElement>(null);
  function joystick(e: React.PointerEvent) {
    const el = joyRef.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    input.current = Math.hypot(dx, dy) > 0.18 ? { x: dx, y: dy } : null;
    if (input.current) voiceMove.current = null;
  }

  const fine = sceneFineDetail(scene.seedPrefix);
  const a = avatar.current, c = companion.current;
  const carryIcon = (id: string | null) =>
    objectsRef.current.find((o) => o.id === id)?.icon;

  return (
    <Card title={scene.title}
      sub={`Walk and run like a real person on this planet, pick up and carry things, command your companion, meet living-face citizens — tap a citizen (❗) to talk speech-to-speech and accept their mini-quest. Movement and dialogue preview are free; collecting a quest item, talking to ${scene.keeperName}, or accepting a citizen mini-quest costs 1 credit on success (owner free forever).`}>
      <div id="movement" className="space-y-3">
        <div role="application" tabIndex={0}
          aria-label="Movement stage. Use W A S D or arrow keys to walk, Shift to run, E to pick up, Q to drop, T to talk. Or tap a destination, use the joystick, a controller, or voice commands below."
          className="relative w-full overflow-hidden rounded-2xl outline-none ring-1 ring-white/15 focus:ring-violet-400"
          style={{ aspectRatio: "100/62",
                   background: scene.sky }}
          onClick={(e) => {
            const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
            const x = ((e.clientX - r.left) / r.width) * 100;
            const y = ((e.clientY - r.top) / r.height) * 62;
            voiceMove.current = null;
            avatar.current = reduced
              ? { ...avatar.current, pos: { x, y }, target: null }
              : { ...avatar.current, target: { x, y } };
          }}
          onKeyDown={(e) => {
            const key = e.key.toLowerCase();
            if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) e.preventDefault();
            if (key === "e") pickup();
            else if (key === "q") drop();
            else if (key === "t") void talk();
            else keys.current.add(key);
          }}
          onKeyUp={(e) => keys.current.delete(e.key.toLowerCase())}
          onBlur={() => keys.current.clear()}>
          <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 1000 620" preserveAspectRatio="none">
            {Array.from({ length: 70 }, (_, i) => {
              const h = scene.seedPrefix.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
              const x = ((i * 137 + h * 31) % 1000), y = ((i * 89 + h) % 300);
              return <circle key={i} cx={x} cy={y} r={1 + (i % 3)} fill="#fff" opacity={0.25 + (i % 5) * 0.12} />;
            })}
            <ellipse cx="240" cy="660" rx="560" ry="150" fill="rgba(0,0,0,0.28)" />
            <ellipse cx="820" cy="680" rx="540" ry="170" fill="rgba(0,0,0,0.38)" />
            {Array.from({ length: 14 }, (_, i) => {
              const h = scene.seedPrefix.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
              const x = (i * 73 + h) % 960, bh = 60 + ((i * 47 + h) % 130);
              return (
                <g key={`b${i}`} opacity="0.55">
                  <rect x={x} y={430 - bh} width="42" height={bh} rx="6" fill="rgba(10,8,40,0.75)" />
                  {Array.from({ length: 6 }, (_, w) => (
                    <rect key={w} x={x + 7 + (w % 3) * 12} y={442 - bh + Math.floor(w / 3) * 26}
                      width="6" height="8" fill="#ffd97a" opacity={0.35 + ((i + w) % 4) * 0.16} />
                  ))}
                </g>
              );
            })}
            <circle cx="880" cy="78" r="34" fill="#ffe9a8" opacity="0.9" />
            <circle cx="896" cy="66" r="30" fill="rgba(20,16,60,0.85)" />
            <path d="M0 500 Q 250 460 500 500 T 1000 500 V620 H0 Z" fill="rgba(0,0,0,0.30)" />
            <path d="M0 560 Q 300 525 620 560 T 1000 555 V620 H0 Z" fill="rgba(0,0,0,0.42)" />
            {/* v31 finer graphics: parallax ridge, lit-window midground,
                winding path, drifting particles (static if reduced) */}
            <polygon aria-hidden fill="rgba(15,10,45,0.55)"
              points={fine.ridge.map((pt) => `${pt.x * 10},${pt.y * 6.2}`).join(" ") + " 1000,620 0,620"} />
            {fine.buildings.map((b, i) => (
              <g key={`fb${i}`} opacity="0.8">
                <rect x={b.x * 10} y={470 - b.h * 6} width={b.w * 10} height={b.h * 6}
                  rx="8" fill={`hsl(${b.hue} 45% 14% / 0.85)`} />
                {Array.from({ length: 12 }, (_, w) => (
                  <rect key={w} x={b.x * 10 + 8 + (w % 4) * (b.w * 2.2)}
                    y={482 - b.h * 6 + Math.floor(w / 4) * 30}
                    width="7" height="10" fill="#ffd97a"
                    opacity={((i * 7 + w * 3) % 10) / 10 < b.lit ? 0.85 : 0.12} />
                ))}
              </g>
            ))}
            <path d="M60 620 Q 320 520 520 565 T 980 545" fill="none"
              stroke="rgba(255,217,122,0.35)" strokeWidth="10" strokeLinecap="round" />
            {fine.particles.map((pt, i) => (
              <circle key={`fp${i}`} cx={pt.x * 10} cy={pt.y * 6.2} r={pt.r * 1.6}
                fill="#ffe9a8" opacity={reduced ? 0.35 : 0.65}>
                {!reduced && <animate attributeName="cy"
                  values={`${pt.y * 6.2};${pt.y * 6.2 - 14};${pt.y * 6.2}`}
                  dur={`${4 + pt.delay}s`} repeatCount="indefinite" />}
              </circle>
            ))}
          </svg>
          {Object.entries(PLACES).map(([name, p]) => (
            <div key={name} className="absolute -translate-x-1/2 -translate-y-1/2 text-center"
              style={{ left: `${p.x}%`, top: `${(p.y / 62) * 100}%` }}>
              <div className="text-2xl" aria-hidden>{p.icon}</div>
              <div className="text-[10px] font-semibold capitalize text-white/90">{name}</div>
            </div>
          ))}
          {OBSTACLES.map((o) => (
            <div key={o.label} aria-hidden
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/10 ring-1 ring-white/20"
              style={{ left: `${o.x}%`, top: `${(o.y / 62) * 100}%`,
                       width: `${o.r * 2}%`, aspectRatio: "1" }} />
          ))}
          {objectsRef.current.filter((o) => !taken.current.has(o.id)).map((o) => (
            <div key={o.id} className="absolute -translate-x-1/2 -translate-y-1/2 text-xl"
              style={{ left: `${o.x}%`, top: `${(o.y / 62) * 100}%` }}
              aria-label={`${o.name}${o.questItem ? ", quest item, 1 credit to collect" : ""}`}>
              {o.icon}
            </div>
          ))}
          {scene.citizens.map((cit) => (
            <button key={cit.seed} type="button"
              onClick={(e) => { e.stopPropagation(); openCitizenDialogue(cit); }}
              className="absolute -translate-x-1/2 -translate-y-full bg-transparent text-center outline-none focus:ring-2 focus:ring-amber-300 rounded-xl"
              style={{ left: `${cit.x}%`, top: `${(cit.y / 62) * 100}%`, width: 56, minHeight: 44, zIndex: Math.round(cit.y) }}
              aria-label={`Talk to ${cit.name}, ${cit.speciesLabel ?? "citizen"}, ${cit.role}, feeling ${cit.expression}. Mini-quest ${questStates[cit.seed] ?? "available, accept 1 credit, owner free"}`}>
              <span aria-hidden className="block text-[11px] leading-none">
                {questStates[cit.seed] === "done" ? "✅"
                  : questStates[cit.seed] === "accepted" ? "⏳" : "❗"}
              </span>
              <LivingFace seed={cit.seed} name={cit.name} size={40}
                expression={cit.expression} reducedMotion={reduced}
                talkingText={dialogue?.seed === cit.seed ? citizenLine : ""} />
              <div className="text-[9px] font-semibold leading-tight text-white drop-shadow">
                {cit.speciesIcon ?? ""} {cit.name.split(" ")[0]}<br /><span className="font-normal opacity-80">{cit.role} · tap to talk</span>
              </div>
            </button>
          ))}
          <Figure actor={c} hue={150} label="Companion" reduced={reduced}
            seed={`companion:${scene.seedPrefix}`} carryingIcon={carryIcon(c.carrying)}
            expression={mode === "fetch" ? "excited" : mode === "guard" ? "determined" : "happy"}
            talkingText={caption.startsWith("Companion") ? caption : ""} />
          <Figure actor={a} hue={265} label="You" reduced={reduced}
            seed={`avatar:${scene.seedPrefix}`} carryingIcon={carryIcon(a.carrying)}
            expression={a.carrying ? "proud"
              : a.state === "run" ? "determined"
              : a.state === "walk" ? "curious"
              : expressionForText(caption)} />
          {/* v31 foreground near-layer props */}
          {fine.foreground.map((fg, i) => (
            <div key={`fg${i}`} aria-hidden title={fg.label}
              className="pointer-events-none absolute -translate-x-1/2"
              style={{ left: `${fg.x}%`, bottom: "1%", zIndex: 70,
                       fontSize: `${Math.round(18 * fg.scale)}px`,
                       filter: "drop-shadow(0 3px 4px rgba(0,0,0,0.55))" }}>
              {fg.icon}
            </div>
          ))}
        </div>
        {dialogue && (
          <section aria-label={`Dialogue with ${dialogue.name}`}
            className="rounded-2xl border border-amber-300/30 bg-amber-500/10 p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 id="citizen-dialogue-heading" tabIndex={-1}
                className="font-bold text-white outline-none">
                💬 {dialogue.speciesIcon ?? ""} {dialogue.name} · {dialogue.role}
                {dialogue.speciesLabel ? ` · ${dialogue.speciesLabel}` : ""}
              </h3>
              <button type="button" onClick={() => setDialogue(null)}
                className="min-h-[44px] rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white">
                Close dialogue
              </button>
            </div>
            <p role="status" aria-live="polite" className="text-sm text-amber-50">
              {citizenLine || citizenOpener(dialogue)}
            </p>
            <p className="text-xs text-slate-300">
              Mini-quest: {citizenQuestText(dialogue)}{" "}
              State: <b className="text-white">
                {questStates[dialogue.seed] === "done" ? "✅ completed (claimed once)"
                  : questStates[dialogue.seed] === "accepted" ? "⏳ accepted — collect the quest item, then report back here"
                  : "❗ available"}
              </b>. Dialogue preview/opener free; accepting charges{" "}
              <b className="text-white">1 credit on success (owner James 0)</b> via
              server receipt, failure uncharged. Quest state saves on this
              device for this scene (labelled on-device, not a server quest row).
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary min-h-[44px]"
                onClick={() => speakLine(citizenLine || citizenOpener(dialogue))}>
                🔊 Hear opener
              </button>
              <button type="button" onClick={listenDialogue} aria-pressed={listening}
                className={`min-h-[44px] rounded-lg px-4 py-2 font-semibold text-white ${listening ? "bg-red-600" : "bg-fuchsia-600"}`}>
                {listening ? "🔴 Listening… speak now" : "🎙️ Reply by voice (speech-to-speech)"}
              </button>
              {!questStates[dialogue.seed] && (
                <button type="button" className="btn-primary min-h-[44px]"
                  onClick={() => void acceptCitizenQuest()}>
                  ⚔️ Accept mini-quest · 1 credit (owner 0)
                </button>
              )}
              {questStates[dialogue.seed] === "accepted" && (
                <button type="button" className="btn-primary min-h-[44px]"
                  disabled={!!questItem && !inventory.some((o) => o.id === questItem.id)}
                  onClick={claimCitizenQuest}>
                  {questItem && !inventory.some((o) => o.id === questItem.id)
                    ? `Collect the ${questItem.name} in the scene first`
                    : "🏆 Report back & claim (included, claim-once)"}
                </button>
              )}
              {questStates[dialogue.seed] === "done" && (
                <span className="inline-flex min-h-[44px] items-center rounded-lg bg-emerald-600/30 px-3 text-sm text-emerald-50">
                  ✅ Reward claimed once — no duplicate farming
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2" role="group"
              aria-label={`Ask ${dialogue.name} about a topic (free dialogue preview)`}>
              <span className="inline-flex min-h-[44px] items-center text-xs font-semibold text-slate-300">
                Ask about (free preview):
              </span>
              {([["festival", "🎉 Festival"], ["weather", "🌤️ Weather & sky"],
                 ["quest-help", "🧭 Quest help"]] as const).map(([topic, label]) => (
                <button key={topic} type="button" aria-label={`Ask about ${label}`}
                  onClick={() => citizenTopic(topic)}
                  className="min-h-[44px] rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold text-white ring-1 ring-white/20">
                  {label}
                </button>
              ))}
            </div>
            <form className="flex flex-wrap gap-2"
              onSubmit={(e) => { e.preventDefault(); if (reply.trim()) citizenRespond(reply, false); }}>
              <input value={reply} onChange={(e) => setReply(e.target.value)}
                aria-label={`Reply to ${dialogue.name}`}
                placeholder='Reply… try "festival", "weather", "quest help" or "the moons"'
                className="min-h-[44px] min-w-[220px] flex-1 rounded-lg bg-black/40 px-3 py-2 text-white outline-none ring-1 ring-white/15 focus:ring-amber-300" />
              <button type="submit" className="btn-primary min-h-[44px]">Send reply</button>
            </form>
          </section>
        )}
        <details className="rounded-xl bg-white/5 px-3 py-2 text-xs text-slate-300">
          <summary className="min-h-[44px] cursor-pointer font-semibold text-white">
            ✨ Finer detail here — ground, light, weather, sound, signage
          </summary>
          <ul className="mt-1 space-y-1">
            {fine.textureNotes.map((line) => <li key={line}>• {line}</li>)}
            <li>• Foreground: {fine.foreground.map((f) => f.label).join(", ")}</li>
            <li>• Detail fingerprint {fine.fingerprint} — generated seeded detail, unique to this place; LOD scales to your phone, reduced-motion stills particles.</li>
          </ul>
        </details>

        <div className="flex flex-wrap items-center gap-3">
          <div ref={joyRef} role="slider" aria-label="Virtual joystick — drag to walk"
            aria-valuetext={a.state}
            className="relative h-24 w-24 shrink-0 touch-none rounded-full bg-white/10 ring-1 ring-white/25"
            onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); joystick(e); }}
            onPointerMove={(e) => { if (e.buttons) joystick(e); }}
            onPointerUp={() => { input.current = null; }}
            onPointerCancel={() => { input.current = null; }}>
            <div className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-500/80" />
          </div>
          <div className="min-w-[220px] flex-1 space-y-2">
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary min-h-[44px]" onClick={pickup}>✋ Pick up</button>
              <button className="btn-primary min-h-[44px]" onClick={drop}>Drop</button>
              <button className="btn-primary min-h-[44px]" onClick={() => void talk()}>💬 Talk to {scene.keeperName} · 1 credit</button>
              <button className="btn-primary min-h-[44px]"
                onClick={() => { voiceMove.current = null; avatar.current = { ...avatar.current, target: null }; say("Stopping."); }}>
                ⏹ Stop
              </button>
            </div>
            <div className="flex flex-wrap gap-2" aria-label="Companion commands">
              {(["follow", "stay", "come", "fetch", "scout", "guard", "emote", "talk"] as CompanionAction[])
                .map((act) => (
                  <button key={act} onClick={() => companionCommand(act)}
                    className={`min-h-[44px] rounded-lg px-3 py-1.5 text-sm capitalize text-white ${mode === act ? "bg-emerald-600" : "bg-white/10"}`}>
                    Companion: {act}
                  </button>
                ))}
            </div>
            <div className="flex flex-wrap gap-2" aria-label="Walk to a place">
              {Object.keys(PLACES).map((name) => (
                <button key={name} onClick={() => runCommand(`go to the ${name}`)}
                  className="min-h-[44px] rounded-lg bg-white/10 px-3 py-1.5 text-sm capitalize text-white">
                  Go to {name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <form className="flex flex-wrap gap-2"
          onSubmit={(e) => { e.preventDefault(); if (command.trim()) runCommand(command); }}>
          <button type="button" onClick={listen} aria-pressed={listening}
            className={`min-h-[44px] rounded-lg px-4 py-2 font-semibold text-white ${listening ? "bg-red-600" : "bg-fuchsia-600"}`}>
            {listening ? "🔴 Listening… speak now" : "🎙️ Voice command"}
          </button>
          <input value={command} onChange={(e) => setCommand(e.target.value)}
            aria-label="Type a movement or companion command"
            placeholder='Try: "walk forward" · "go to the market" · "pick up the crystal" · "companion fetch"'
            className="min-h-[44px] min-w-[240px] flex-1 rounded-lg bg-black/40 px-3 py-2 text-white outline-none ring-1 ring-white/15 focus:ring-violet-400" />
          <button type="submit" className="btn-primary min-h-[44px]">Do it</button>
          <label className="flex min-h-[44px] items-center gap-2 text-sm text-slate-200">
            <input type="checkbox" checked={speak} onChange={(e) => setSpeak(e.target.checked)} />
            Speak replies aloud
          </label>
          <label className="flex min-h-[44px] items-center gap-2 text-sm text-slate-200">
            <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} />
            Reduced motion (teleport)
          </label>
        </form>

        {caption && <p role="status" aria-live="polite"
          className="rounded-lg bg-violet-500/15 px-4 py-2 text-sm text-violet-100">{caption}</p>}
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
          <span className="font-semibold text-white">Inventory:</span>
          {inventory.length === 0
            ? <span>empty — collect a glowing quest item (1 credit each, owner free)</span>
            : inventory.map((o) => (
              <span key={o.id} className="rounded-full bg-white/10 px-3 py-1">{o.icon} {o.name}</span>))}
        </div>
        <ul className="space-y-1 text-xs text-slate-400" aria-label="Movement journal">
          {log.map((line, i) => <li key={i}>• {line}</li>)}
        </ul>
        <p className="text-xs text-slate-500">
          Inputs: voice or typed commands, tap-to-move, joystick, WASD/arrows + Shift run
          (E pick up, Q drop, T talk), gamepad left stick + A/B/X/Y where the browser
          exposes a controller. Voice listening only runs after you tap the mic in the
          open app — no background or locked-phone wake word is claimed, and nothing is
          recorded or kept. {scene.crowdNote}
        </p>
      </div>
    </Card>
  );
}
