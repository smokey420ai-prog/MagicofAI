"use client";

/**
 * Companion Maker — the 21-avatar roster (V4 §5/§39) + consent records.
 * ORIGINAL designs only — no copyrighted characters, no
 * Rick Sanchez / Jon Snow / Michonne references.
 *
 * SOURCE OF TRUTH: the server. "Your characters" below is
 * GET /characters (user-scoped rows, via the signed-in /api/backend
 * proxy). The 21 starter companions are SEED DEFINITIONS only — they
 * are not live data and are never presented as your characters until
 * you add one, which POSTs a real row to /characters (the backend
 * seed that creates all 21 automatically has not landed yet).
 * A card shows a playable preview only when a preview asset exists
 * (none do yet — the buttons open the customizer / character forge
 * instead of faking a preview).
 *
 * Consent: wired to the server (GET/POST /v1/consent,
 * POST /v1/consent/{id}/revoke, GET /v1/consent/status). Records
 * stored in this browser before the endpoint landed stay local and
 * are labelled as such. A revoked record pauses likeness/voice use
 * of its subject — characters whose subject matches a revoked record
 * are badged as paused, and the server enforces the block on casting
 * (POST /v1/stories/{id}/characters) and voice cloning.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  consentStatus, godGet, godPost, grantConsent, listConsent, loadLocal, revokeConsent, saveLocal,
  type ConsentRecord,
} from "@/lib/god";

/* ---------- starter companion seed definitions (not live data) ---------- */
interface StarterPersona {
  id: string;
  name: string;
  role: string;
  tagline: string;
  style: string;
  voice: string;
  /** Voice preset id from the web voice-preset list. */
  voicePreset: string;
  effect: string;
  /** Effect id in the server effects library (core/effects.py). */
  effectId: string;
  /** true = Creator-only effect; adding sends no effect id and the
   *  server picks its role default instead (see addPersona). */
  effectCreatorOnly: boolean;
  /** Original design note — no copyrighted character is referenced. */
  design: string;
}

const STARTER_COMPANIONS: StarterPersona[] = [
  { id: "nova", name: "Nova", role: "Galaxy Guide", tagline: "Your first hello in the Magic of AI universe.", style: "Star-chart navigator, violet cloak, constellation freckles", voice: "Warm, bright, curious", voicePreset: "bright-hero", effect: "Cosmic sparkle", effectId: "cosmic", effectCreatorOnly: false, design: "Original: a young star-mapper with a telescope staff." },
  { id: "titan", name: "Titan", role: "Guardian", tagline: "Steady hands for big builds.", style: "Armoured sentinel, stone-and-gold plating", voice: "Deep, calm, measured", voicePreset: "deep-commander", effect: "Gold shield aura", effectId: "holy", effectCreatorOnly: true, design: "Original: a gentle mountain-forged guardian." },
  { id: "ember", name: "Ember", role: "Creative Companion", tagline: "Sparks first, polish later.", style: "Fire-painter, ember-tipped braids", voice: "Playful, quick, encouraging", voicePreset: "playful-scout", effect: "Fire trail", effectId: "fire", effectCreatorOnly: false, design: "Original: a flame-ink artist with a spark brush." },
  { id: "orbit", name: "Orbit", role: "Explorer", tagline: "Let's see what's over the next hill.", style: "Wayfarer with a brass compass and sky-blue scarf", voice: "Bright, wandering, open", voicePreset: "bright-hero", effect: "Wind swirl", effectId: "aurora", effectCreatorOnly: true, design: "Original: a sky-road explorer." },
  { id: "sage", name: "Sage", role: "Mentor", tagline: "Slow down. The answer is usually the second question.", style: "Elder scholar, moss-green robes, lantern", voice: "Slow, kind, precise", voicePreset: "warm-narrator", effect: "Soft glow", effectId: "holy", effectCreatorOnly: true, design: "Original: a lantern-lit teacher of old roads." },
  { id: "echo", name: "Echo", role: "Music Companion", tagline: "Every idea has a rhythm.", style: "Sound-weaver, headphones, waveform ribbons", voice: "Melodic, rhythmic", voicePreset: "playful-scout", effect: "Sound-wave rings", effectId: "aurora", effectCreatorOnly: true, design: "Original: a beat-keeper who hears patterns." },
  { id: "cleo", name: "Cleo", role: "Strategist", tagline: "The board is bigger than the next move.", style: "Tactician, ink-black coat, chess-piece brooch", voice: "Crisp, confident, dry-witted", voicePreset: "deep-commander", effect: "Ice lattice", effectId: "ice", effectCreatorOnly: false, design: "Original: a quiet grand-strategist." },
  { id: "byte", name: "Byte", role: "Tech Helper", tagline: "Small bug, big fix.", style: "Circuit sprite, glowing seams, tool belt", voice: "Chipper, exact, fast", voicePreset: "playful-scout", effect: "Lightning sparks", effectId: "lightning", effectCreatorOnly: true, design: "Original: a pocket-sized engineer sprite." },
  { id: "aurora", name: "Aurora", role: "Calm Guide", tagline: "Breathe. Begin again.", style: "Dawn-keeper, pastel aurora veil", voice: "Soft, slow, steady", voicePreset: "soft-storyteller", effect: "Aurora shimmer", effectId: "aurora", effectCreatorOnly: true, design: "Original: a keeper of quiet mornings." },
  { id: "rivet", name: "Rivet", role: "Inventor", tagline: "What if we bolted it to the other thing?", style: "Tinker-smith, goggles, brass apron", voice: "Eager, practical, hands-on", voicePreset: "playful-scout", effect: "Gear sparks", effectId: "lightning", effectCreatorOnly: true, design: "Original: a workshop inventor." },
  { id: "lyra", name: "Gody", role: "Creative Guide", tagline: "The wizard's first apprentice — your everyday co-creator.", style: "Star-apprentice, violet hood, rune notebook", voice: "Warm, curious, clear", voicePreset: "warm-narrator", effect: "Violet runes", effectId: "arcane", effectCreatorOnly: false, design: "Original: the wizard's apprentice and the face of the assistant." },
  { id: "phoenix", name: "Phoenix", role: "Guardian", tagline: "Burn it down, build it better.", style: "Ash-and-flame warden, ember wings", voice: "Fierce, hopeful, direct", voicePreset: "bright-hero", effect: "Phoenix flame", effectId: "fire", effectCreatorOnly: false, design: "Original: a rebirth warden." },
  { id: "mako", name: "Mako", role: "Explorer", tagline: "Deep water, clear eyes.", style: "Sea-ranger, wave-blue coat, harpoon staff", voice: "Even, observant, dry", voicePreset: "warm-narrator", effect: "Water ripple", effectId: "water", effectCreatorOnly: true, design: "Original: a deep-sea ranger." },
  { id: "hex", name: "Hex", role: "Problem Solver", tagline: "Six sides to every problem.", style: "Puzzle-mage, hexagonal sigils", voice: "Analytical, playful", voicePreset: "playful-scout", effect: "Hex glyphs", effectId: "arcane", effectCreatorOnly: false, design: "Original: a geometry puzzle-mage." },
  { id: "pip", name: "Pip", role: "Idea Grower", tagline: "Small seeds, tall stories.", style: "Garden sprite, sprout hat, seed pouch", voice: "Cheerful, gentle, curious", voicePreset: "soft-storyteller", effect: "Nature bloom", effectId: "nature", effectCreatorOnly: false, design: "Original: a seed-keeping garden sprite." },
  { id: "valkyrie", name: "Valkyrie", role: "Action Coach", tagline: "Move. Then move better.", style: "Sky-fighter, winged helm, training leathers", voice: "Bold, encouraging, loud", voicePreset: "bright-hero", effect: "Storm charge", effectId: "lightning", effectCreatorOnly: true, design: "Original: a sky-training coach (not a mythic namesake likeness)." },
  { id: "drift", name: "Drift", role: "Project Companion", tagline: "Keep the thread. I'll hold the map.", style: "Cloud-sailor, drifting cloak, chart scrolls", voice: "Relaxed, organised, dry", voicePreset: "warm-narrator", effect: "Cloud drift", effectId: "aurora", effectCreatorOnly: true, design: "Original: a slow-sailing project keeper." },
  { id: "mira", name: "Mira", role: "Support Assistant", tagline: "I've got the details.", style: "Kind quartermaster, ledger, warm shawl", voice: "Patient, clear, reassuring", voicePreset: "soft-storyteller", effect: "Warm glow", effectId: "holy", effectCreatorOnly: true, design: "Original: a careful quartermaster." },
  { id: "cosmos", name: "Cosmos", role: "All-Purpose Companion", tagline: "One companion, every sky.", style: "Galaxy wanderer, starfield cloak", voice: "Even, wise, welcoming", voicePreset: "warm-narrator", effect: "Galaxy swirl", effectId: "cosmic", effectCreatorOnly: false, design: "Original: a wandering keeper of many skies." },
  { id: "onyx", name: "Onyx", role: "Cyber Guardian", tagline: "Locked down. Checked twice.", style: "Shadow-warden, obsidian armour, cyan visor", voice: "Quiet, precise, watchful", voicePreset: "deep-commander", effect: "Shadow veil", effectId: "shadow", effectCreatorOnly: true, design: "Original: a night-shift security warden." },
  { id: "atlas", name: "Atlas", role: "Owner AI Assistant", tagline: "The owner's science-minded mentor — original design.", style: "Scholar-mentor, starry robes, orrery of small worlds", voice: "Thoughtful, rigorous, encouraging", voicePreset: "warm-narrator", effect: "Cosmic sparkle", effectId: "cosmic", effectCreatorOnly: false, design: "Original science-minded mentor. Owner-gated: only the owner sees this assistant's controls." },
];

/* ---------- server character row (GET /characters) ---------- */
interface ServerCharacter {
  id: string;
  name: string;
  role: string | null;
  backstory: string | null;
  style_preset: string;
  appearance: {
    voice?: { preset?: string };
    effect?: { id?: string } | string;
    /** Seeded roster rows carry the persona block + markers. */
    persona?: { tagline?: string; style?: string; voice?: string; effect?: string; design?: string };
    roster_id?: string;
    owner_only?: boolean;
  } | null;
  is_public?: boolean;
  created_at: string;
}

function effectIdOf(c: ServerCharacter): string | null {
  const e = c.appearance?.effect;
  if (!e) return null;
  return typeof e === "string" ? e : e.id ?? null;
}

const SELF_SUBJECTS = new Set(["my own", "myself", "me", "my own likeness", "my own voice"]);

export default function AvatarRosterClient() {
  const [characters, setCharacters] = useState<ServerCharacter[]>([]);
  const [rosterLive, setRosterLive] = useState<boolean | null>(null);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [consentLive, setConsentLive] = useState<boolean | null>(null);
  const [consentGate, setConsentGate] = useState<{ likeness: boolean; voice: boolean } | null>(null);
  const [localLeftover, setLocalLeftover] = useState(0);
  const [subject, setSubject] = useState("");
  const [kind, setKind] = useState<"likeness" | "voice">("likeness");
  const [scope, setScope] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const local = loadLocal<ConsentRecord[]>("avatar.consents", []);
    // Consent: server first; the browser store is the fallback only
    // while the endpoint is not live.
    listConsent().then((r) => {
      setConsentLive(r.live);
      if (r.live && r.data) {
        setConsents(r.data);
        if (local.length > 0) setLocalLeftover(local.length);
      } else {
        setConsents(local);
      }
    });
    consentStatus().then((r) => {
      if (r.live && r.data) setConsentGate({ likeness: r.data.likeness, voice: r.data.voice });
    });
    godGet<Record<string, unknown>[]>("characters", true).then((r) => {
      setRosterLive(r.live);
      if (r.live && Array.isArray(r.data)) {
        setCharacters(r.data.map((c) => ({
          id: String(c.id ?? ""),
          name: String(c.name ?? "Untitled"),
          role: (c.role as string | null) ?? null,
          backstory: (c.backstory as string | null) ?? null,
          style_preset: String(c.style_preset ?? "cinematic-realistic"),
          appearance: (c.appearance as ServerCharacter["appearance"]) ?? null,
          is_public: typeof c.is_public === "boolean" ? c.is_public : undefined,
          created_at: String(c.created_at ?? new Date().toISOString()),
        })));
      } else if (!r.live) {
        setRosterError(r.error ?? "backend returned no characters");
      }
    });
  }, []);

  const addedNames = new Set(characters.map((c) => c.name.toLowerCase()));

  /** A revoked consent pauses likeness/voice use of its subject: an
   *  exact name match, a "my own" record covering your own rows, or a
   *  record with no subject (kind-level — it gates the whole kind). */
  function revokedFor(name: string): ConsentRecord | null {
    const n = name.toLowerCase();
    return consents.find((c) =>
      c.revoked_at && (c.subject === "" || c.subject.toLowerCase() === n || SELF_SUBJECTS.has(c.subject.toLowerCase()))
    ) ?? null;
  }

  async function addPersona(p: StarterPersona) {
    if (busyId) return;
    setBusyId(p.id);
    const body: Record<string, unknown> = {
      name: p.name,
      role: p.role,
      backstory: `${p.tagline} ${p.design}`,
      appearance: {
        voice: { preset: p.voicePreset, pitch: "medium", speed: "normal", clone_voice_id: null, clone_requested: false },
        // Creator-only effects are left out: the server picks its role
        // default instead of failing the whole create (the card says so).
        ...(p.effectCreatorOnly ? {} : { effect: { id: p.effectId, intensity: 0.7 } }),
      },
    };
    const r = await godPost<Record<string, unknown>>("characters", body, true);
    setBusyId(null);
    if (!r.live || !r.data) {
      setNotice(`Could not add ${p.name} — ${r.error ?? "the server refused the request"}. (Starter allows 5 characters; Creator allows 21.)`);
      return;
    }
    const data = r.data;
    setCharacters((cs) => [{
      id: String(data.id ?? ""),
      name: String(data.name ?? p.name),
      role: (data.role as string | null) ?? p.role,
      backstory: (data.backstory as string | null) ?? null,
      style_preset: String(data.style_preset ?? "cinematic-realistic"),
      appearance: (data.appearance as ServerCharacter["appearance"]) ?? null,
      created_at: String(data.created_at ?? new Date().toISOString()),
    }, ...cs]);
    setNotice(`${p.name} is now one of your characters (saved on the server).`);
  }

  async function grant() {
    if (!subject.trim()) return;
    if (consentLive) {
      const r = await grantConsent(kind, subject.trim(), scope.trim() || "personal_use");
      if (!r.live || !r.data) {
        setNotice("The server did not record consent. Error: " + (r.error ?? "unknown"));
        return;
      }
      setConsents((cs) => [r.data as ConsentRecord, ...cs]);
      setSubject(""); setScope("");
      const s = await consentStatus();
      if (s.live && s.data) setConsentGate({ likeness: s.data.likeness, voice: s.data.voice });
      return;
    }
    const rec: ConsentRecord = {
      id: `consent_${Date.now().toString(36)}`,
      kind,
      subject: subject.trim(),
      scope: scope.trim() || "Use in my own Magic of AI projects only",
      granted_at: new Date().toISOString(),
      revoked_at: null,
    };
    const next = [rec, ...consents];
    setConsents(next);
    saveLocal("avatar.consents", next);
    setSubject(""); setScope("");
    setNotice("Recorded in this browser only — the /v1/consent backend is not connected yet. Grant it again once it lands to move it to the server.");
  }

  async function revoke(id: string) {
    const target = consents.find((c) => c.id === id);
    if (!target) return;
    if (target.server) {
      const r = await revokeConsent(id);
      if (!r.live || !r.data) {
        setNotice("The server did not revoke the record. Error: " + (r.error ?? "unknown"));
        return;
      }
      setConsents((cs) => cs.map((c) => (c.id === id ? (r.data as ConsentRecord) : c)));
      const s = await consentStatus();
      if (s.live && s.data) setConsentGate({ likeness: s.data.likeness, voice: s.data.voice });
      return;
    }
    const next = consents.map((c) => (c.id === id ? { ...c, revoked_at: new Date().toISOString() } : c));
    setConsents(next);
    saveLocal("avatar.consents", next);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-sm text-slate-300">
          21 original companions — each with a role, voice profile and signature effect (one of the
          14 effects from the avatar customizer). No copyrighted characters: every design here is
          original. A companion never claims to be human, and likeness or voice use needs a consent
          record below — revocable at any time. Revoking pauses future use of that subject.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {rosterLive === null
            ? "Checking your characters on the server…"
            : rosterLive
              ? "Your characters below are real server rows."
              : `Your characters could not be loaded from the server (${rosterError ?? "not connected"}) — the starter list below is seed definitions, not your characters.`}
        </p>
      </div>

      {notice && <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-200">{notice}</p>}

      <section>
        <h2 className="text-lg font-bold text-white">Your characters</h2>
        {characters.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">
            {rosterLive === false
              ? "Not loaded — the characters backend did not answer."
              : "No characters on your account yet — add a starter companion below, or build your own in Character Forge."}
          </p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {characters.map((c) => {
              const revoked = revokedFor(c.name);
              const persona = c.appearance?.persona;
              return (
                <article key={c.id} className="galaxy-panel p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-lg font-bold text-white">{c.name}</p>
                    {c.role && <span className="badge badge-violet">{c.role}</span>}
                  </div>
                  {persona?.tagline && <p className="mt-1 text-sm text-slate-300">{persona.tagline}</p>}
                  {!persona?.tagline && c.backstory && <p className="mt-1 text-sm text-slate-300">{c.backstory}</p>}
                  {persona?.style && <p className="mt-2 text-xs text-slate-400">Style: {persona.style}</p>}
                  <p className="mt-1 text-xs text-slate-400">
                    Voice: {persona?.voice ?? c.appearance?.voice?.preset ?? "—"} · Effect: {persona?.effect ?? effectIdOf(c) ?? "—"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Saved {new Date(c.created_at).toLocaleDateString()} · {c.style_preset}</p>
                  <p className="mt-1 flex flex-wrap gap-1">
                    {c.appearance?.roster_id && <span className="badge">Starter roster</span>}
                    {c.appearance?.owner_only && <span className="badge badge-amber">Owner-only</span>}
                  </p>
                  {revoked && (
                    <p className="mt-2 badge badge-red">{revoked.kind} use paused — consent{revoked.subject ? ` for “${revoked.subject}”` : ""} revoked {revoked.revoked_at ? new Date(revoked.revoked_at).toLocaleDateString() : ""}. Casting and voice cloning are blocked server-side until consent is granted again.</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link href={`/characters/${c.id}`} className="btn-ghost btn-sm min-h-[48px]">Open →</Link>
                    <Link href={`/characters/${c.id}/sheet`} className="btn-ghost btn-sm min-h-[48px]">Character sheet →</Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-lg font-bold text-white">Starter companions — seed definitions</h2>
        <p className="mt-1 text-sm text-slate-400">
          These 21 are the V4 starter roster as seed definitions. They become real characters on
          your account only when you add them (or when the backend seed lands). Adding one saves a
          real row — it is not a local copy.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STARTER_COMPANIONS.map((a) => {
            const added = addedNames.has(a.name.toLowerCase());
            return (
              <article key={a.id} className="galaxy-panel p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-lg font-bold text-white">{a.name}</p>
                  <span className="badge badge-violet">{a.role}</span>
                </div>
                <p className="mt-1 text-sm text-slate-300">{a.tagline}</p>
                <p className="mt-2 text-xs text-slate-400">Style: {a.style}</p>
                <p className="mt-1 text-xs text-slate-400">Voice: {a.voice} · Effect: {a.effect}{a.effectCreatorOnly ? " (Creator-only — added with the server's default effect)" : ""}</p>
                <p className="mt-1 text-xs text-slate-500">{a.design}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {added ? (
                    <span className="badge badge-green min-h-[48px]">On your account ✓</span>
                  ) : (
                    <button className="btn-primary btn-sm min-h-[48px]" onClick={() => addPersona(a)} disabled={busyId === a.id || rosterLive === false}>
                      {busyId === a.id ? "Adding…" : "Add to my characters"}
                    </button>
                  )}
                  <Link href="/avatar" className="btn-ghost btn-sm min-h-[48px]">Customize →</Link>
                  <Link href="/characters" className="btn-ghost btn-sm min-h-[48px]">Character Forge →</Link>
                </div>
                <p className="mt-2 text-xs text-slate-500">No animated preview yet — a card shows a playable preview only when a preview asset exists.</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">Consent records — likeness &amp; voice</h2>
        <p className="mt-1 text-sm text-slate-400">
          Put-Yourself-Into-Story/TV and voice cloning require a consent record for the person whose
          likeness or voice is used. Records are revocable; revocation stops future use — the server
          enforces the block on casting and voice cloning, with no override.
          {consentGate && (
            <> Current gate: likeness use is <b className="text-white">{consentGate.likeness ? "allowed" : "blocked"}</b>, voice use is <b className="text-white">{consentGate.voice ? "allowed" : "blocked"}</b>.</>
          )}
          {consentLive === false && " Records below are stored in this browser — the /v1/consent backend is not connected yet."}
          {consentLive === true && " Records below are server rows."}
          {localLeftover > 0 && ` ${localLeftover} record(s) from this browser predate the server endpoint — grant them again above to move them to the server.`}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <select className="input min-h-[48px] w-auto" value={kind} onChange={(e) => setKind(e.target.value as "likeness" | "voice")} aria-label="Consent kind">
            <option value="likeness">Likeness</option>
            <option value="voice">Voice</option>
          </select>
          <input className="input min-h-[48px] flex-1" placeholder="Whose likeness / voice? (e.g. my own)" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Consent subject" />
          <input className="input min-h-[48px] flex-1" placeholder="Scope (e.g. my own projects only)" value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Consent scope" />
          <button className="btn-primary min-h-[48px]" onClick={grant} disabled={!subject.trim()}>Record consent</button>
        </div>
        {consents.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">No consent records yet — likeness/voice generation is refused until one exists.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {consents.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/30 p-3">
                <p className="text-sm text-white"><b>{c.kind}</b> — {c.subject || "whole kind (no subject)"} · {c.scope} · granted {new Date(c.granted_at).toLocaleDateString()}
                  {c.revoked_at ? <span className="badge badge-red ml-2">revoked {new Date(c.revoked_at).toLocaleDateString()}</span> : <span className="badge badge-green ml-2">active</span>}
                  {c.server ? <span className="badge ml-2">server</span> : <span className="badge ml-2">this browser only</span>}
                </p>
                {!c.revoked_at && <button className="btn-ghost btn-sm min-h-[48px]" onClick={() => revoke(c.id)}>Revoke</button>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
