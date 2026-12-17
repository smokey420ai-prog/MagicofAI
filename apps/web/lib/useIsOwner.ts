"use client";

import { useEffect, useState } from "react";

/**
 * Client-side owner check — reads the `acol_role` cookie the demo auth
 * flow sets (non-httpOnly, same precedent as SubscriptionManager reading
 * `acol_user`). UI gating only: the real enforcement is server-side
 * (middleware redirects non-owners off /owner/*, the (owner) layout
 * redirects, and the /api/backend proxy + backend 403 non-owners on
 * owner-only paths). Defaults to false until the cookie is read, so a
 * non-owner never flashes owner-only UI.
 */
export function useIsOwner(): boolean {
  const [isOwner, setIsOwner] = useState(false);
  useEffect(() => {
    const match = document.cookie.match(/(?:^|; )acol_role=([^;]*)/);
    setIsOwner(match?.[1] === "owner");
  }, []);
  return isOwner;
}
