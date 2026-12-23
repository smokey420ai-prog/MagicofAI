/** Tier ranking (Cycle 3): one source of truth so higher tiers are
 *  never locked out of lower-tier features. Universe = all features; Multiverse $100 = all features + most credits/lowest costs/highest caps,
 *  owner = everything free forever, trial = EVERYTHING (same as Universe $70). */
export const TIER_RANK: Record<string, number> = {
  free: 0, locked: 0, starter: 1, creator: 2, pro: 3, studio: 4, universe: 5, trial: 5, multiverse: 6, owner: 7,
};

export function tierRank(tier: string | null | undefined): number {
  return TIER_RANK[(tier ?? "free").toLowerCase()] ?? 0;
}

/** True when `tier` is at least `minimum` (e.g. atLeastTier(t, "creator")
 *  is true for creator, pro, studio, universe, trial and owner). */
export function atLeastTier(
  tier: string | null | undefined,
  minimum: string,
): boolean {
  return tierRank(tier) >= tierRank(minimum);
}
