import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Canonical sign-up route is /register; /signup redirects there. */
export default function SignupRedirect() {
  redirect("/register");
}
