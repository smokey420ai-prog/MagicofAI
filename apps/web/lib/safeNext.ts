/** Validate a post-login `next` redirect: same-origin absolute paths only.
 *  Rejects protocol-relative (//evil.com), backslash tricks, absolute URLs,
 *  and auth pages (loop). Returns null when unsafe/absent. */
export function safeNext(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let v: string;
  try {
    v = decodeURIComponent(raw);
  } catch {
    return null;
  }
  if (!v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return null;
  if (v.includes("\\") || /[\u0000-\u001f]/.test(v)) return null;
  const path = v.split(/[?#]/)[0];
  if (["/sign-in", "/login", "/register", "/signup", "/api/auth/logout"].includes(path)) return null;
  return v;
}
