import FeaturePage from "@/components/FeaturePage";

export const metadata = { title: "Rewards" };

/**
 * Rewards — honest stub. There is no rewards backend yet, so this
 * page says so instead of showing invented points or prizes.
 * Wallet balances / payouts live at /wallet in the meantime.
 */
export default function Page() {
  return (
    <FeaturePage
      icon="🎁"
      title="Rewards"
      sub="Earn for creating, sharing and inviting — coming with the rewards backend"
      status={{
        kind: "not-connected",
        endpoint: "/rewards",
        detail:
          "the rewards backend (points, streaks & redemptions) is not implemented yet, so there is nothing to earn or redeem right now.",
      }}
      links={[
        { href: "/create", label: "Create something", primary: true },
        { href: "/wallet", label: "Open Wallet" },
      ]}
    />
  );
}
