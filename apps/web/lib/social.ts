"use client";

/* Real social/profile client — talks to the FastAPI backend through
   the signed-in /api/backend proxy (session token forwarded server-side).
   Endpoints (verified in apps/api/routers):
   - GET/PATCH /users/me, GET /users?q=, GET /users/{id}
   - POST/DELETE /users/{id}/follow
   - GET /posts?author_id=, POST/DELETE /posts/{id}/like
   - GET /v1/account/export, GET /voice/clones
   There is NO preferences endpoint and NO direct-messages endpoint and
   NO voice-clone delete endpoint yet — callers must label those honestly
   instead of faking persistence. */

import { godDelete, godGet, godPatch, godPost, type ApiResult } from "./god";

export interface RealUser {
  id: string;
  email: string;
  username?: string | null;
  name?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
  location?: string | null;
  role: string;
  created_at?: string;
  followers_count?: number;
  following_count?: number;
  posts_count?: number;
  is_following?: boolean;
}

export interface RealPost {
  id: string;
  author_id: string;
  author_name?: string | null;
  body: string;
  media_url?: string | null;
  likes_count: number;
  comments_count: number;
  liked_by_me?: boolean;
  created_at: string;
}

export const displayName = (u: RealUser) =>
  u.display_name || u.name || u.username || u.email;

export const initialsOf = (name: string) =>
  name.split(/\s+/).map((w) => w[0]).filter(Boolean).join("").slice(0, 2).toUpperCase() || "?";

export const getMe = () => godGet<RealUser>("users/me", true);

export const updateMe = (patch: {
  display_name?: string;
  bio?: string;
  location?: string;
}) => godPatch<RealUser>("users/me", patch, true);

export const getUserProfile = (id: string) =>
  godGet<RealUser>(`users/${encodeURIComponent(id)}`, true);

export const listUsers = (q?: string) =>
  godGet<RealUser[]>(`users?limit=30${q ? `&q=${encodeURIComponent(q)}` : ""}`, true);

export const followUser = (id: string) =>
  godPost(`users/${encodeURIComponent(id)}/follow`, {}, true);

export const unfollowUser = (id: string) =>
  godDelete(`users/${encodeURIComponent(id)}/follow`, true);

export const listPosts = (authorId?: string) =>
  godGet<{ items: RealPost[]; total: number }>(
    `posts?limit=50${authorId ? `&author_id=${encodeURIComponent(authorId)}` : ""}`,
    true
  );

export const likePost = (id: string) =>
  godPost<{ liked: boolean; likes_count: number }>(`posts/${encodeURIComponent(id)}/like`, {}, true);

export const unlikePost = (id: string) =>
  godDelete<{ liked: boolean; likes_count: number }>(`posts/${encodeURIComponent(id)}/like`, true);

export const getAccountExport = () =>
  godGet<Record<string, unknown>>("v1/account/export", true);

export interface VoiceClones {
  cloned: boolean;
  clones: { id: string; voice_id: string; name: string }[];
  stub?: boolean;
  detail?: string;
}
export const listVoiceClones = () => godGet<VoiceClones>("voice/clones", true);

export function errorText<T>(r: ApiResult<T>, fallback: string): string {
  if (r.status === 401) return "Your session expired — sign in again.";
  return r.error ? `${fallback} (${r.error})` : fallback;
}
