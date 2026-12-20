import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safeNext";

export const dynamic = "force-dynamic";

/** Canonical sign-in route is /sign-in; /login redirects there,
 *  preserving a validated same-origin ?next= target. */
export default function LoginRedirect({ searchParams }: { searchParams?: { next?: string } }) {
  const next = safeNext(searchParams?.next);
  redirect(next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in");
}
