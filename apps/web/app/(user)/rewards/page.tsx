import RewardsClient from "@/components/RewardsClient";

export const metadata = { title: "Rewards — Magic of AI Multiverse" };

export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">🎁 Rewards</h1>
        <p className="page-sub">Your real credits, creations and creator level</p>
      </div>
      <RewardsClient />
    </div>
  );
}
