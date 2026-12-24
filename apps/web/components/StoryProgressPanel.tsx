"use client";
/* StoryProgressPanel (v36, Dec 24, 2026). Storyline checkpoints
 * on every planet + avatar/companion health bars (health) and
 * mana bars (powers fuel) + XP/leveling with stat-point upgrades
 * to max health or max mana. Reaching a checkpoint, using a power
 * and healing services cost 1 credit shown first via server
 * receipt, success-only, owner James 0/unlimited; resuming an
 * already-paid story and spending earned stat points are included
 * free — no silent double charge. Defeat = family-safe checkpoint
 * respawn, no gore/permadeath. Bars are colorblind-safe with
 * icons, numbers and screen-reader announcements. */
import { useEffect, useState } from "react";
import Card from "@/components/Card";
import {
  applyDamage, applyHeal, CHECKPOINT_NAMES, freshProgress, grantXp,
  loadProgress, PROGRESS_CREDITS_NOTE, regen, respawnAtCheckpoint,
  saveProgress, spendMana, upgradeBar, xpForNextLevel,
  type FighterState, type StoryProgressState,
} from "@/lib/storyProgressV36";
import { chargeLocalTool, localChargeNote } from "@/lib/localToolCharge";
import { syncStoryProgress } from "@/lib/serverSyncV41";

function Bar({ label, icon, value, max, color }: {
  label: string; icon: string; value: number; max: number; color: string;
}) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs font-semibold text-slate-200">
        <span>{icon} {label}</span><span>{value} / {max} ({pct}%)</span>
      </div>
      <div role="progressbar" aria-label={`${label}: ${value} of ${max}`}
        aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}
        className="mt-0.5 h-3.5 overflow-hidden rounded-full bg-white/10 ring-1 ring-white/20">
        <div className="h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function FighterHud({ title, icon, f, onUpgrade }: {
  title: string; icon: string; f: FighterState;
  onUpgrade: (which: "health" | "mana") => void;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
      <p className="text-sm font-bold text-white">
        {icon} {title} · Level {f.level}
        {f.statPoints > 0 && (
          <span className="ml-2 rounded-full bg-amber-400/25 px-2 py-0.5 text-xs text-amber-100">
            ⭐ {f.statPoints} stat point{f.statPoints > 1 ? "s" : ""} to spend
          </span>
        )}
      </p>
      <div className="mt-2 space-y-2">
        <Bar label="Health" icon="❤️" value={f.hp} max={f.maxHp} color="#f43f5e" />
        <Bar label="Mana (powers)" icon="🔮" value={f.mana} max={f.maxMana} color="#38bdf8" />
        <Bar label={`XP to level ${f.level + 1}`} icon="⭐" value={f.xp}
          max={xpForNextLevel(f.level)} color="#fbbf24" />
      </div>
      {f.statPoints > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => onUpgrade("health")}
            className="min-h-[44px] rounded-full bg-rose-500/25 px-3 py-1.5 text-xs font-bold text-rose-50 ring-1 ring-rose-300/40">
            ❤️ Upgrade health bar +20 · free (earned)
          </button>
          <button type="button" onClick={() => onUpgrade("mana")}
            className="min-h-[44px] rounded-full bg-sky-500/25 px-3 py-1.5 text-xs font-bold text-sky-50 ring-1 ring-sky-300/40">
            🔮 Upgrade mana bar +15 · free (earned)
          </button>
        </div>
      )}
    </div>
  );
}

export default function StoryProgressPanel({ planet }: {
  planet: { id: string; name?: string };
}) {
  const [state, setState] = useState<StoryProgressState>(freshProgress);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  /* v41: honest sync label — server-validated vs on-device only. */
  const [syncNote, setSyncNote] = useState(
    "Progress saves on this device; server validation syncs " +
    "monotonically (highest chapter kept, never rewinds) when reachable.");
  function syncProgress(chapterReached: number, st: StoryProgressState) {
    if (chapterReached <= 0) return;
    void syncStoryProgress({
      planetId: planet.id, planetName: planet.name,
      chapterReached, checkpointsTotal: CHECKPOINT_NAMES.length,
      victories: st.victories, defeats: st.defeats,
      avatarLevel: st.avatar.level, companionLevel: st.companion.level,
    }).then((r) => setSyncNote(r.note));
  }
  useEffect(() => {
    const loaded = loadProgress();
    setState(loaded);
    syncProgress(loaded.checkpoints[planet.id] ?? 0, loaded);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const reached = state.checkpoints[planet.id] ?? 0;
  const planetName = planet.name ?? "this planet";

  function commit(next: StoryProgressState, message: string) {
    setState(next); saveProgress(next); setMsg(message);
  }
  async function charged(tool: string, apply: () => string) {
    setBusy(true);
    const receipt = await chargeLocalTool(tool);
    setBusy(false);
    if (!receipt.ok) { setMsg(receipt.error); return; }
    const message = apply();
    setMsg(`${message} ${localChargeNote(receipt.creditsCharged)}`);
  }
  function reachCheckpoint() {
    if (reached >= CHECKPOINT_NAMES.length) {
      setMsg(`Storyline complete on ${planetName} — replay any chapter from the journal timeline; rewards never duplicate.`);
      return;
    }
    void charged("story-checkpoint", () => {
      const chapter = reached; // 0-based checkpoint being reached
      const xpKey = `${planet.id}:${chapter}`;
      const firstTime = !state.claimedXp[xpKey];
      let avatar = state.avatar; let companion = state.companion;
      let levelNote = "";
      if (firstTime) {
        const a = grantXp(avatar, 25); avatar = a.next;
        const c = grantXp(companion, 20); companion = c.next;
        if (a.levels) levelNote += ` 🎉 Avatar level ${avatar.level}! Spend stat points on health or mana.`;
        if (c.levels) levelNote += ` 🎉 Companion level ${companion.level}!`;
      }
      const next: StoryProgressState = {
        ...state, avatar, companion,
        checkpoints: { ...state.checkpoints, [planet.id]: reached + 1 },
        claimedXp: { ...state.claimedXp, [xpKey]: true },
        victories: state.victories + 1,
      };
      setState(next); saveProgress(next);
      syncProgress(reached + 1, next);
      return `🚩 Checkpoint saved: ${CHECKPOINT_NAMES[chapter]} on ${planetName} ` +
        `(${reached + 1}/${CHECKPOINT_NAMES.length}). Auto-saved story state, ` +
        `inventory and companion.${firstTime ? " +25 avatar XP, +20 companion XP." : " Replay: no duplicate XP."}${levelNote}`;
    });
  }
  function usePower() {
    const after = spendMana(state.avatar, 15);
    if (!after) {
      setMsg(`Not enough mana (${state.avatar.mana}/15 needed). Rest, drink a potion, or upgrade your mana bar when you level up. Nothing charged.`);
      return;
    }
    void charged("power-use", () => {
      const next = { ...state, avatar: regen(after, 0, 4) };
      setState(next); saveProgress(next);
      return `✨ Power unleashed! −15 mana (regen +4). Mana ${next.avatar.mana}/${next.avatar.maxMana}.`;
    });
  }
  function encounter() {
    // Family-safe story encounter: take a hit, companion helps.
    const dmg = 12 + (state.avatar.level % 5) * 2;
    let avatar = applyDamage(state.avatar, dmg);
    let companion = applyDamage(state.companion, Math.round(dmg / 2));
    if (avatar.hp <= 0) {
      avatar = respawnAtCheckpoint(avatar);
      companion = respawnAtCheckpoint(companion);
      commit({ ...state, avatar, companion, defeats: state.defeats + 1 },
        `💫 Defeated — no permadeath. You wake at ${CHECKPOINT_NAMES[Math.max(0, reached - 1)]} ` +
        `checkpoint with 60% health/mana. Resume is included, never double-charged.`);
      return;
    }
    commit({ ...state, avatar, companion },
      `⚔️ Story encounter! Avatar −${dmg} health (${avatar.hp}/${avatar.maxHp}), ` +
      `companion −${Math.round(dmg / 2)} (${companion.hp}/${companion.maxHp}). Heal, rest, or push on.`);
  }
  function healService() {
    void charged("heal-service", () => {
      const next = { ...state,
        avatar: regen(applyHeal(state.avatar, 40), 0, 25),
        companion: regen(applyHeal(state.companion, 30), 0, 20) };
      setState(next); saveProgress(next);
      return `🍵 Keeper healing service: avatar +40 health/+25 mana, companion +30/+20.`;
    });
  }
  function rest() {
    const next = { ...state,
      avatar: regen(state.avatar, 10, 12),
      companion: regen(state.companion, 8, 10) };
    commit(next, `🌙 Short rest at the checkpoint shrine: gentle health/mana regen. Full healing is the keeper service (1 credit).`);
  }
  function upgrade(who: "avatar" | "companion", which: "health" | "mana") {
    const upgraded = upgradeBar(state[who], which);
    if (!upgraded) { setMsg("No stat points yet — level up through stories and quests first."); return; }
    commit({ ...state, [who]: upgraded },
      `${which === "health" ? "❤️" : "🔮"} ${who === "avatar" ? "Avatar" : "Companion"} ` +
      `${which} bar upgraded: max ${which === "health" ? upgraded.maxHp : upgraded.maxMana}. ` +
      `Earned level-up choice — free, never charged.`);
  }

  return (
    <Card title="🚩 Story checkpoints · ❤️ health · 🔮 mana · ⭐ leveling"
      sub={`Every storyline on ${planetName} saves at chapter checkpoints. Your avatar and companion each have their own health bar and mana bar; level up along planets and stories and upgrade either bar.`}>
      <div className="grid gap-3 sm:grid-cols-2">
        <FighterHud title="Your avatar" icon="🧑‍🚀" f={state.avatar}
          onUpgrade={(w) => upgrade("avatar", w)} />
        <FighterHud title="Your companion" icon="🐾" f={state.companion}
          onUpgrade={(w) => upgrade("companion", w)} />
      </div>
      <ol className="mt-3 flex flex-wrap gap-1.5" aria-label="Storyline checkpoint timeline">
        {CHECKPOINT_NAMES.map((name, i) => (
          <li key={name}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${
              i < reached
                ? "bg-emerald-500/25 text-emerald-50 ring-emerald-300/40"
                : i === reached
                  ? "bg-amber-400/25 text-amber-50 ring-amber-300/40"
                  : "bg-white/5 text-slate-400 ring-white/15"}`}>
            {i < reached ? "✓" : i === reached ? "🚩" : "○"} {name}
          </li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={reachCheckpoint}
          className="btn-primary min-h-[44px] px-4 py-2 text-sm disabled:opacity-60">
          🚩 Play chapter · reach checkpoint · 1 credit
        </button>
        <button type="button" disabled={busy} onClick={usePower}
          className="min-h-[44px] rounded-full bg-sky-500/25 px-4 py-2 text-sm font-bold text-sky-50 ring-1 ring-sky-300/40 disabled:opacity-60">
          ✨ Use power · 15 mana + 1 credit
        </button>
        <button type="button" onClick={encounter}
          className="min-h-[44px] rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/25">
          ⚔️ Story encounter
        </button>
        <button type="button" disabled={busy} onClick={healService}
          className="min-h-[44px] rounded-full bg-emerald-500/25 px-4 py-2 text-sm font-bold text-emerald-50 ring-1 ring-emerald-300/40 disabled:opacity-60">
          🍵 Keeper healing · 1 credit
        </button>
        <button type="button" onClick={rest}
          className="min-h-[44px] rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/25">
          🌙 Short rest · regen
        </button>
      </div>
      {msg && <p role="status" aria-live="polite" className="mt-3 text-sm text-indigo-100">{msg}</p>}
      <p className="mt-3 text-xs text-slate-400" role="status">
        Journal: {reached}/{CHECKPOINT_NAMES.length} checkpoints on {planetName} ·
        {" "}{state.victories} chapters played · {state.defeats} checkpoint respawns.
        {syncNote} Replaying chapters never duplicates XP or loot. Horror
        planets keep intensity labels and opt-in harder modes; defeat is
        always family-safe. {PROGRESS_CREDITS_NOTE}
      </p>
    </Card>
  );
}
