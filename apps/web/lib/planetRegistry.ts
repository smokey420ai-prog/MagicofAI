/* Planet registry client types + fetch helpers (Dec 23, 2026 scale
 * wave). Public previews via /api/registry BFF; signed-in actions via
 * /api/backend proxy (godPost). Browsing free; entering counts
 * allowance once; actions cost credits on success; owner free. */

export interface PlanetSummary {
  id: string; index: number; cls: string; class_label: string;
  icon: string; subtype: string; name: string; genre: string;
  setting: string; flavor: string;
  core: { label: string; href: string };
  skills: string[]; skill_labels: string[];
  population: { tier: string; citizens_min: number; citizens_label: string };
  hue: number; fingerprint: string; detail_path: string;
  origin: string; credit_note: string; allowance_note: string;
  source?: string; category?: string; runs_inside?: boolean;
  free_basis_label?: string; equivalent?: string;
  subcollection?: string; cartoon_family?: string; art_style?: string;
  content_rating?: string; originality_note?: string;
  horror_family?: string; horror_atmosphere?: string;
  safety_controls?: string;
  genre_tags?: string[];
  difficulty?: { tier: string; extreme_optional: boolean;
    credit_cost: string; hints: string; anti_frustration: string;
    challenge_kinds: string[] };
}

export interface PlanetDetail extends PlanetSummary {
  districts: string[];
  cast: { featured_min: number; featured_max: number; note: string };
  citizens: { count_min: number; each_has_mini_quest: boolean;
              each_has_brain: boolean; note: string };
  quests: { main: boolean; side: boolean; citizen_mini_quests: boolean;
            emergent_rotating: boolean; arc: string };
  mini_game: string;
  features: { core_first: boolean; app_feature: boolean;
              tool_feature: boolean; skill_moons: string[]; note: string };
  neighbors_mixed: PlanetSummary[];
  systems: string[]; share_path: string; preview_free: boolean;
  quest_story?: { setup: string; conflict: string; choice: string;
    climax: string; resolution: string; epilogue: string;
    side_story: string;
    main_arc: { arc: string; lore: string;
      this_planet_clue: { moon: string; clue_type: string; clue: string } } };
  epic_game?: { scale: string; modes: string; performance: string } | null;
  story_characters?: { role: string; arc: string; relationship: string }[];
  speech_to_speech?: { talk: string; controls: string; cost: string;
    lanes: string; privacy_safety: string };
}

export async function registryGet<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`/api/registry/${path}`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

const FAV_KEY = "moa-planet-favorites";
const HIST_KEY = "moa-planet-history";

export function localFavorites(): string[] {
  try { return JSON.parse(localStorage.getItem(FAV_KEY) || "[]"); }
  catch { return []; }
}
export function toggleLocalFavorite(id: string): string[] {
  const cur = localFavorites();
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [id, ...cur].slice(0, 200);
  try { localStorage.setItem(FAV_KEY, JSON.stringify(next)); } catch { /* noop */ }
  return next;
}
export function localHistory(): string[] {
  try { return JSON.parse(localStorage.getItem(HIST_KEY) || "[]"); }
  catch { return []; }
}
export function pushLocalHistory(id: string): string[] {
  const next = [id, ...localHistory().filter((x) => x !== id)].slice(0, 100);
  try { localStorage.setItem(HIST_KEY, JSON.stringify(next)); } catch { /* noop */ }
  return next;
}
