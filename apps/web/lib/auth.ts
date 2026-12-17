import { cookies } from "next/headers";

export const ROLE_COOKIE = "acol_role";
export const VIEW_COOKIE = "acol_view";
export const USER_COOKIE = "acol_user";
/** Real backend session token (itsdangerous-signed, issued by the
 * backend email+password / demo-login endpoints). HttpOnly — the
 * browser never reads it; the backend proxy forwards it as a Bearer
 * token. */
export const TOKEN_COOKIE = "acol_token";

export type Role = "user" | "owner";

export interface DemoAccount {
  id: string;
  name: string;
  email: string;
  role: Role;
  plan: string;
  trialDaysLeft: number;
}

/** Demo picker accounts (gated by DEMO_SIGNIN_ENABLED, server-side). */
export const DEMO_ACCOUNTS: Record<string, DemoAccount> = {
  u_nova: {
    id: "u_nova",
    name: "Nova Reyes",
    email: "nova@example.com",
    role: "user",
    plan: "trial",
    trialDaysLeft: 2,
  },
  u_owner: {
    id: "u_owner",
    name: "James Fannin",
    email: "smokey420ai@gmail.com",
    role: "owner",
    plan: "owner",
    trialDaysLeft: 0,
  },
};

export interface Session {
  role: Role | null;
  view: Role | null;
  user: DemoAccount | null;
  /** Real backend session token, or null for demo sessions. */
  token: string | null;
}

/** Read the current session from cookies (server components / route handlers). */
export function getSession(): Session {
  const jar = cookies();
  const role = jar.get(ROLE_COOKIE)?.value as Role | undefined;
  const view = (jar.get(VIEW_COOKIE)?.value as Role | undefined) ?? null;
  let user: DemoAccount | null = null;
  const raw = jar.get(USER_COOKIE)?.value;
  if (raw) {
    try {
      user = JSON.parse(raw) as DemoAccount;
    } catch {
      user = null;
    }
  }
  return {
    role: role === "user" || role === "owner" ? role : null,
    view: view === "user" || view === "owner" ? view : null,
    user,
    token: jar.get(TOKEN_COOKIE)?.value ?? null,
  };
}

/** Set the auth cookies for a demo account login. */
export function setSessionCookies(account: DemoAccount) {
  const jar = cookies();
  const opts = { path: "/", maxAge: 60 * 60 * 24 * 30, sameSite: "lax" as const };
  jar.set(ROLE_COOKIE, account.role, opts);
  jar.set(VIEW_COOKIE, account.role, opts);
  jar.set(USER_COOKIE, JSON.stringify(account), opts);
}

/** Set the auth cookies for a real backend session (email+password
 * or gated demo-login): role/view/user cookies plus the httpOnly
 * backend session token (acol_token) the proxy forwards as Bearer. */
export function setRealSessionCookies(account: DemoAccount, token: string) {
  const jar = cookies();
  const opts = { path: "/", maxAge: 60 * 60 * 24 * 7, sameSite: "lax" as const };
  jar.set(ROLE_COOKIE, account.role, opts);
  jar.set(VIEW_COOKIE, account.role, opts);
  jar.set(USER_COOKIE, JSON.stringify(account), opts);
  jar.set(TOKEN_COOKIE, token, { ...opts, httpOnly: true });
}

/** Clear all auth cookies. */
export function clearSessionCookies() {
  const jar = cookies();
  for (const name of [ROLE_COOKIE, VIEW_COOKIE, USER_COOKIE, TOKEN_COOKIE]) {
    jar.set(name, "", { path: "/", maxAge: 0 });
  }
}

/** Shape of the backend TokenOut (POST /auth/register|login|demo-login). */
export interface BackendTokenOut {
  access_token: string;
  role: string;
  user: {
    id: string;
    email: string;
    username?: string | null;
    name?: string | null;
    role: string;
    trial_ends_at?: string | null;
  };
}

/** Map a backend TokenOut to the session-cookie account shape. */
export function accountFromTokenOut(token: BackendTokenOut): DemoAccount {
  const trialDaysLeft = token.user.trial_ends_at
    ? Math.max(0, Math.ceil((new Date(token.user.trial_ends_at).getTime() - Date.now()) / 86_400_000))
    : 0;
  const role = (token.role === "owner" ? "owner" : "user") as Role;
  return {
    id: token.user.id,
    name: token.user.name ?? token.user.username ?? token.user.email,
    email: token.user.email,
    role,
    plan: role === "owner" ? "owner" : trialDaysLeft > 0 ? "trial" : "free",
    trialDaysLeft,
  };
}
