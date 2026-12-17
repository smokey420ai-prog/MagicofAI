/* Demo sign-in gate (server-side only — never NEXT_PUBLIC_*).
 *
 * DEMO_SIGNIN_ENABLED controls the demo account picker and the
 * demo auth path (/api/auth/demo -> backend POST /auth/demo-login,
 * which enforces the same gate server-side):
 *   - "true"  -> demo sign-in on (local development)
 *   - "false" -> demo sign-in fully disabled (public launch)
 *   - unset   -> on outside production, OFF in production, so a
 *                public deploy is safe by default while local
 *                development (incl. the owner) is never locked out.
 * Real email+password auth is unaffected.
 */
export function demoSigninEnabled(): boolean {
  const raw = process.env.DEMO_SIGNIN_ENABLED?.trim().toLowerCase();
  if (raw === "true" || raw === "1" || raw === "yes") return true;
  if (raw === "false" || raw === "0" || raw === "no") return false;
  return process.env.NODE_ENV !== "production";
}
