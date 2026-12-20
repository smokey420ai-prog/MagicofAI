import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { accounts } from "@/lib/mock";
import Sidebar, { MobileNav } from "@/components/Sidebar";
import TopBar from "@/components/TopBar";
import AppBackground from "@/components/AppBackground";
import TalkToTalk from "@/components/TalkToTalk";

/** Owner Control Center shell — role=owner is enforced by middleware too. */
export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  const session = getSession();
  if (!session.role) redirect("/sign-in");
  if (session.role !== "owner") redirect("/home");

  const account = accounts.find((a) => a.email === session.user?.email);
  const name = session.user?.name ?? account?.name ?? "Owner";
  const email = session.user?.email ?? account?.email ?? "";
  const initials =
    account?.initials ?? name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen">
      <AppBackground />
      <TopBar
        title="Control Center"
        userName={name}
        userEmail={email}
        initials={initials}
        role={session.role}
        view="owner"
      />
      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6 pb-24 sm:px-6 lg:pb-10">
        <Sidebar section="owner" isOwner={session.role === "owner"} />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
      <MobileNav section="owner" />
      <TalkToTalk />
    </div>
  );
}
