import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import Sidebar from "@/components/Sidebar";
import BottomNav from "@/components/BottomNav";
import TopBar from "@/components/TopBar";
import AppBackground from "@/components/AppBackground";
import TalkToTalk from "@/components/TalkToTalk";

/** Owner Control Center shell — role=owner is enforced by middleware too. */
export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  const session = getSession();
  if (!session.role) redirect("/sign-in");
  if (session.role !== "owner") redirect("/home");

  const name = session.user?.name ?? "Owner";
  const email = session.user?.email ?? "";
  const initials =
    name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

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
      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6 pb-28 sm:px-6 lg:pb-28">
        <Sidebar section="owner" isOwner={session.role === "owner"} />
        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1">{children}</main>
      </div>
      <BottomNav isOwner />
      <TalkToTalk />
    </div>
  );
}
