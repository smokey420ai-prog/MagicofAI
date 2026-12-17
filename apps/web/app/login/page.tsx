import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Canonical sign-in route is /sign-in; /login redirects there. */
export default function LoginRedirect() {
  redirect("/sign-in");
}
