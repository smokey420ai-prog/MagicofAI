/** Avatar gradient helper (moved out of the retired mock layer,
 * Cycle 2 Dec 20 2026). Pure presentation — no data. */
export const initialsBg = (initials: string) => {
  const hues = [265, 200, 320, 25, 160, 230, 290, 350];
  const h = hues[(initials.charCodeAt(0) || 0) % hues.length];
  return `linear-gradient(135deg, hsl(${h},70%,45%), hsl(${(h + 40) % 360},80%,60%))`;
};
