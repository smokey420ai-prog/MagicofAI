/* Story Checkpoints + Health/Mana + Leveling (v36, Dec 24, 2026 —
 * James: "give each planet storyline checkpoints and give the
 * avatar health bars all avatars have their own health bar and
 * mana bar for their powers is mana. And their health bar is
 * health. They can upgrade their health bar or upgrade their mana
 * bar as they level up their avatars. Along the planets and
 * stories they do. And just make sure everything still costs
 * credits other than for me.").
 *
 * Every planet storyline has chapter checkpoints (shrine/portal/
 * keeper saves): auto-save on chapter/choice/reward, resume exact
 * story state, journal timeline, replay chapter, no duplicate
 * reward exploit (claimed checkpoints grant XP once). Every avatar
 * AND companion has their own health bar (health) and mana bar
 * (powers fuel), XP/level, damage/heal/mana costs, regen, defeat =
 * family-safe checkpoint respawn, no gore/permadeath by default.
 * Leveling along planets/stories/quests grants stat points to
 * upgrade max health bar or max mana bar (earned choices included
 * free as rewards/accessibility). Story actions, powers, healing
 * services, crafting/upgrading and checkpoint fast-travel cost
 * credits shown first, success-only; basic resume of an already-
 * paid story is included — no silent double charge. Owner James:
 * unlimited, charged 0. State persists on device and syncs with
 * account groups where enabled; server validates credits. */

export interface FighterState {
  level: number; xp: number; statPoints: number;
  maxHp: number; hp: number; maxMana: number; mana: number;
}
export interface StoryProgressState {
  avatar: FighterState;
  companion: FighterState;
  checkpoints: Record<string, number>; // planetId -> chapters reached
  claimedXp: Record<string, boolean>;  // planetId:chapter -> xp granted
  defeats: number; victories: number;
}
export const PROGRESS_KEY = "moa-story-progress-v36";

export const CHECKPOINT_NAMES = [
  "Prologue Shrine", "Arrival Portal", "Rising Trouble Camp",
  "Citizens' Hearth", "Midpoint Twist Gate", "Choice Crossroads",
  "Climax Banner", "Resolution Epilogue Shrine",
] as const;

export function freshFighter(baseHp = 100, baseMana = 60): FighterState {
  return { level: 1, xp: 0, statPoints: 0,
    maxHp: baseHp, hp: baseHp, maxMana: baseMana, mana: baseMana };
}
export function freshProgress(): StoryProgressState {
  return { avatar: freshFighter(100, 60), companion: freshFighter(80, 50),
    checkpoints: {}, claimedXp: {}, defeats: 0, victories: 0 };
}
export function xpForNextLevel(level: number): number {
  return 100 * level;
}
/** Grant XP; returns levels gained. Level-up grants 1 stat point
 *  and refills health/mana (celebration rest). */
export function grantXp(f: FighterState, amount: number): { next: FighterState; levels: number } {
  let { level, xp, statPoints } = f;
  xp += amount; let levels = 0;
  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level); level += 1; statPoints += 1; levels += 1;
  }
  const next = { ...f, level, xp, statPoints };
  if (levels > 0) { next.hp = next.maxHp; next.mana = next.maxMana; }
  return { next, levels };
}
export function upgradeBar(
  f: FighterState, which: "health" | "mana",
): FighterState | null {
  if (f.statPoints <= 0) return null;
  return which === "health"
    ? { ...f, statPoints: f.statPoints - 1, maxHp: f.maxHp + 20, hp: f.hp + 20 }
    : { ...f, statPoints: f.statPoints - 1, maxMana: f.maxMana + 15, mana: f.mana + 15 };
}
export function applyDamage(f: FighterState, dmg: number): FighterState {
  return { ...f, hp: Math.max(0, f.hp - dmg) };
}
export function applyHeal(f: FighterState, amt: number): FighterState {
  return { ...f, hp: Math.min(f.maxHp, f.hp + amt) };
}
export function spendMana(f: FighterState, cost: number): FighterState | null {
  if (f.mana < cost) return null;
  return { ...f, mana: f.mana - cost };
}
export function regen(f: FighterState, hpAmt: number, manaAmt: number): FighterState {
  return { ...f, hp: Math.min(f.maxHp, f.hp + hpAmt),
    mana: Math.min(f.maxMana, f.mana + manaAmt) };
}
export function respawnAtCheckpoint(f: FighterState): FighterState {
  return { ...f, hp: Math.max(1, Math.round(f.maxHp * 0.6)),
    mana: Math.max(1, Math.round(f.maxMana * 0.6)) };
}
export function loadProgress(): StoryProgressState {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return freshProgress();
    const parsed = JSON.parse(raw) as StoryProgressState;
    if (!parsed.avatar || !parsed.companion) return freshProgress();
    return { ...freshProgress(), ...parsed };
  } catch { return freshProgress(); }
}
export function saveProgress(s: StoryProgressState): void {
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(s)); }
  catch { /* storage full/blocked: in-memory only */ }
}
export const PROGRESS_CREDITS_NOTE =
  "Everything still costs credits other than for James, the owner, " +
  "who is always free and unlimited. Reaching story checkpoints, " +
  "using powers and healing services cost credits shown first, " +
  "charged only on success; resuming your already-paid story at a " +
  "checkpoint and spending earned level-up stat points on health/" +
  "mana upgrades are included rewards — never double-charged. " +
  "Insufficient credits opens this world's Credit Pack Store; " +
  "packs never raise planet allowance; no refunds.";
