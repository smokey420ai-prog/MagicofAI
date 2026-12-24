import UserRealmClient from "@/components/UserRealmClient";
import CreditPackStore from "@/components/CreditPackStore";

export const metadata = { title: "My Realm — your assistant, avatar & creations" };

export default function Page() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="page-title">🌌 My Realm</h1>
        <p className="page-sub">
          Your own AI assistant and Avatar, your agents, library and creations —
          do anything you can dream of through them or directly with the tools.
        </p>
      </div>
      <UserRealmClient />
      <CreditPackStore worldName="My Realm" returnTo="/my-realm" />
    </div>
  );
}
