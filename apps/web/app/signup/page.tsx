import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safeNext";

export const dynamic = "force-dynamic";

/** Canonical sign-up route is /register; /signup redirects there,
 *  preserving a validated same-origin ?next= target. */
export default function SignupRedirect({ searchParams }: { searchParams?: { next?: string } }) {
  const next = safeNext(searchParams?.next);
  redirect(next ? `/register?next=${encodeURIComponent(next)}` : "/register");
}
