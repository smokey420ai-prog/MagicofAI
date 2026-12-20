/** Tier ranking (Cycle 3): one source of truth so higher tiers are
 *  never locked out of lower-tier features. Studio = everything,
 *  owner = everything free forever, trial = full Creator access. */
export const TIER_RANK: Record<string, number> = {
  free: 0, starter: 1, trial: 2, creator: 2, pro: 3, studio: 4, owner: 5,
};

export function tierRank(tier: string | null | undefined): number {
  return TIER_RANK[(tier ?? "free").toLowerCase()] ?? 0;
}

/** True when `tier` is at least `minimum` (e.g. atLeastTier(t, "creator")
 *  is true for creator, pro, studio, trial and owner). */
export function atLeastTier(
  tier: string | null | undefined,
  minimum: string,
): boolean {
  return tierRank(tier) >= tierRank(minimum);
}
