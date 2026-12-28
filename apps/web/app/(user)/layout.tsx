import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import Sidebar from "@/components/Sidebar";
import TopBar from "@/components/TopBar";
import BottomNav from "@/components/BottomNav";
import AppBackground from "@/components/AppBackground";
import TalkToTalk from "@/components/TalkToTalk";
import LockedGate from "@/components/LockedGate";
import StarphoneHud from "@/components/StarphoneHud";

/* v45 game shell: lazy client-only chunks so every signed-in page
 * keeps its bundle lean — Menu HUD (top-left) + avatar command deck
 * (bottom-left), both collapsible and free to view. */
const GameShellHud = dynamic(() => import("@/components/GameShellHud"), { ssr: false });
const AvatarCommandDeck = dynamic(() => import("@/components/AvatarCommandDeck"), { ssr: false });
/* v46: translucent VR app screen + portal transition + framed guard,
 * lazy chunks so signed-in bundles stay lean. */
const AvatarAppScreen = dynamic(() => import("@/components/AvatarAppScreen"), { ssr: false });
/* v45 first-run guide: new users make avatar + agents/companion, then
 * enter the world (skippable to defaults). Owner never sees it. */
const OnboardingAvatarAgents = dynamic(
  () => import("@/components/OnboardingAvatarAgents"), { ssr: false });

/** User App shell: sidebar + top bar (with owner role switcher) around every user page.
 *  BottomNav is the persistent Cinely-style floating nav (Home / Explore /
 *  + Create / Rewards / My Movies / More) — it replaces the old MobileNav here.
 *  The sidebar is untouched and keeps working on desktop. */
export default function UserLayout({ children }: { children: React.ReactNode }) {
  const session = getSession();
  if (!session.role) redirect("/sign-in");

  const name = session.user?.name ?? "Creator";
  const email = session.user?.email ?? "";
  const initials =
    name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const view = session.view ?? session.role;

  return (
    <div className="min-h-screen">
      <AppBackground />
      <TopBar
        title="User App"
        userName={name}
        userEmail={email}
        initials={initials}
        role={session.role}
        view={view}
      />
      <LockedGate />
      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6 pb-28 sm:px-6 lg:pb-28">
        <Sidebar section="user" isOwner={session.role === "owner"} />
        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1">{children}</main>
      </div>
      <BottomNav isOwner={session.role === "owner"} />
      <TalkToTalk />
      <StarphoneHud />
      <GameShellHud isOwner={session.role === "owner"} />
      <AvatarCommandDeck />
      <AvatarAppScreen />
      <OnboardingAvatarAgents isOwner={session.role === "owner"} />
    </div>
  );
}
